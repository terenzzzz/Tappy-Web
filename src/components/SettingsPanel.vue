<script setup>
import { computed, ref, watch } from "vue";
import {
  fetchApiKey,
  fetchCurrentUser,
  fetchDevices,
  humanizeError,
  rotateApiKey,
  updateLeaderboardSettings
} from "../api.js";
import { loadSettings, logout, saveSettings } from "../settings.js";
import { showToast } from "../toast.js";
import { deviceTitle, formatLastSeen, isDeviceOnline, platformLabel } from "../devices.js";
import PlatformIcon from "./PlatformIcon.vue";

const props = defineProps({
  open: { type: Boolean, required: true }
});

const emit = defineEmits(["close", "saved", "logout", "leaderboard-changed"]);

const apiKey = ref(loadSettings().apiKey);
const visible = ref(false);
const message = ref(null);
const messageTone = ref("ok");
const busy = ref(false);
const revealing = ref(false);
const confirmRotate = ref(false);

const current = computed(() => loadSettings());

const devices = ref([]);
const devicesLoading = ref(false);
const devicesError = ref("");

const deviceRows = computed(() =>
  devices.value.map((d) => ({
    id: d.deviceId,
    title: deviceTitle(d),
    platform: platformLabel(d.platform),
    platformRaw: String(d.platform || ""),
    lastSeen: formatLastSeen(d.lastSeenAt),
    online: isDeviceOnline(d.lastSeenAt)
  }))
);

async function loadDevices() {
  if (!current.value.token) {
    devices.value = [];
    return;
  }
  devicesLoading.value = true;
  devicesError.value = "";
  try {
    const res = await fetchDevices();
    devices.value = Array.isArray(res.devices) ? res.devices : [];
  } catch (err) {
    devices.value = [];
    devicesError.value = humanizeError(err, "设备列表加载失败");
  } finally {
    devicesLoading.value = false;
  }
}

const email = ref("");
const lbOptIn = ref(false);
const lbAnonymous = ref(true);
const lbLoading = ref(false);
const lbBusy = ref(false);
const lbError = ref("");

async function loadLeaderboardSettings() {
  if (!current.value.token) return;
  lbLoading.value = true;
  lbError.value = "";
  try {
    const me = await fetchCurrentUser();
    email.value = me.email || "";
    lbOptIn.value = Boolean(me.leaderboard?.opt_in);
    lbAnonymous.value = me.leaderboard?.anonymous !== false;
  } catch (err) {
    lbError.value = humanizeError(err, "排行榜设置加载失败");
  } finally {
    lbLoading.value = false;
  }
}

/** Toggles save immediately; roll back the switch if the request fails. */
async function changeLeaderboard(patch) {
  if (lbBusy.value || lbLoading.value) return;
  const prev = { optIn: lbOptIn.value, anonymous: lbAnonymous.value };
  if (patch.optIn !== undefined) lbOptIn.value = patch.optIn;
  if (patch.anonymous !== undefined) lbAnonymous.value = patch.anonymous;
  lbBusy.value = true;
  lbError.value = "";
  try {
    const saved = await updateLeaderboardSettings(patch);
    lbOptIn.value = Boolean(saved.opt_in);
    lbAnonymous.value = saved.anonymous !== false;
    emit("leaderboard-changed");
  } catch (err) {
    lbOptIn.value = prev.optIn;
    lbAnonymous.value = prev.anonymous;
    lbError.value = humanizeError(err, "保存失败");
  } finally {
    lbBusy.value = false;
  }
}

/** Hidden state always shows password dots; never the raw key or a key-like placeholder. */
const maskedDisplay = computed(() => {
  if (visible.value) return apiKey.value;
  if (apiKey.value) return apiKey.value;
  if (current.value.token || revealing.value) return "0".repeat(32);
  return "";
});

watch(
  () => props.open,
  async (open) => {
    if (!open) return;
    apiKey.value = loadSettings().apiKey;
    visible.value = false;
    message.value = null;
    messageTone.value = "ok";
    confirmRotate.value = false;
    loadDevices();
    loadLeaderboardSettings();

    // Prefetch so the password field shows mask dots instead of the placeholder.
    if (!apiKey.value && current.value.token) {
      revealing.value = true;
      try {
        await ensureApiKey();
      } catch {
        // Keep empty; user can still retry via the eye button.
      } finally {
        revealing.value = false;
      }
    }
  }
);

function persistKey(nextKey) {
  const s = loadSettings();
  saveSettings({
    apiKey: nextKey,
    token: s.token,
    username: s.username
  });
  apiKey.value = nextKey;
}

function persist() {
  persistKey(apiKey.value);
  messageTone.value = "ok";
  message.value = "已保存";
  emit("saved");
}

async function ensureApiKey() {
  if (apiKey.value) return apiKey.value;
  if (!current.value.token) return "";
  const result = await fetchApiKey();
  persistKey(result.api_key);
  return result.api_key;
}

async function toggleReveal() {
  if (visible.value) {
    visible.value = false;
    return;
  }

  if (!current.value.token) {
    visible.value = true;
    return;
  }

  revealing.value = true;
  message.value = null;
  try {
    await ensureApiKey();
    visible.value = true;
  } catch (err) {
    messageTone.value = "error";
    message.value = humanizeError(err, "查询失败");
  } finally {
    revealing.value = false;
  }
}

async function copyApiKey() {
  if (!visible.value || !apiKey.value) return;
  try {
    await navigator.clipboard.writeText(apiKey.value);
    message.value = null;
    showToast("已复制");
  } catch {
    messageTone.value = "error";
    message.value = "复制失败";
  }
}

function askRotate() {
  message.value = null;
  confirmRotate.value = true;
}

function cancelRotate() {
  if (busy.value) return;
  confirmRotate.value = false;
}

async function confirmRotateAction() {
  busy.value = true;
  message.value = null;
  try {
    const result = await rotateApiKey();
    persistKey(result.api_key);
    visible.value = true;
    confirmRotate.value = false;
    messageTone.value = "ok";
    message.value = "新 API Key 已生成并保存。";
  } catch (err) {
    messageTone.value = "error";
    message.value = humanizeError(err, "重新生成失败");
    confirmRotate.value = false;
  } finally {
    busy.value = false;
  }
}

function handleLogout() {
  logout();
  emit("logout");
}
</script>

<template>
  <div
    v-if="open"
    class="settings-backdrop"
    role="dialog"
    aria-modal="true"
    @click.self="emit('close')"
  >
    <div class="settings-panel">
      <div class="settings-header">
        <div>
          <h2>账号设置</h2>
        </div>
        <button type="button" class="settings-close" aria-label="关闭" @click="emit('close')">
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              d="M6 6l12 12M18 6L6 18"
            />
          </svg>
        </button>
      </div>

      <div class="settings-meta">
        <div v-if="email" class="settings-meta-item">
          <span class="settings-meta-label">邮箱</span>
          <span class="settings-meta-value">{{ email }}</span>
        </div>
        <div v-if="current.username" class="settings-meta-item">
          <span class="settings-meta-label">用户名</span>
          <span class="settings-meta-value">{{ current.username }}</span>
        </div>
      </div>

      <section class="settings-section">
        <div class="field settings-field">
          <div class="settings-field-head">
            <span>API Key</span>
            <button
              v-if="current.token"
              type="button"
              class="text-btn settings-rotate"
              :disabled="busy || revealing"
              @click="askRotate"
            >
              重新生成
            </button>
          </div>
          <div class="settings-key-wrap">
            <input
              :type="visible ? 'text' : 'password'"
              :value="maskedDisplay"
              class="settings-input settings-key-input"
              :class="{ 'is-visible': visible }"
              :placeholder="revealing ? '加载中…' : '点击右侧眼睛查看'"
              readonly
              :tabindex="visible ? 0 : -1"
              :title="visible ? '点击复制' : undefined"
              :aria-label="visible ? 'API Key，点击复制' : 'API Key'"
              autocapitalize="off"
              autocorrect="off"
              spellcheck="false"
              autocomplete="off"
              @click="copyApiKey"
            />
            <button
              type="button"
              class="settings-eye"
              :disabled="revealing"
              :aria-label="visible ? '隐藏 API Key' : '查看 API Key'"
              :title="visible ? '隐藏' : '查看'"
              @click="toggleReveal"
            >
              <svg
                v-if="!visible"
                viewBox="0 0 24 24"
                width="18"
                height="18"
                aria-hidden="true"
              >
                <path
                  fill="currentColor"
                  d="M12 5c-5.5 0-9.7 4.1-11 7 1.3 2.9 5.5 7 11 7s9.7-4.1 11-7c-1.3-2.9-5.5-7-11-7zm0 12a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-2.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"
                />
              </svg>
              <svg v-else viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M3.3 2.2 2.2 3.3l3.1 3.1C3.3 8 1.7 9.9 1 12c1.3 2.9 5.5 7 11 7 2 0 3.8-.5 5.4-1.3l3.3 3.3 1.1-1.1L3.3 2.2zM12 17c-4.1 0-7.5-2.7-9-5 .7-1.2 1.9-2.6 3.5-3.6l2 2A5 5 0 0 0 12 17zm0-10c4.1 0 7.5 2.7 9 5-.5.9-1.3 1.9-2.3 2.8l-1.5-1.5c.5-.4.9-.9 1.1-1.3A10.7 10.7 0 0 0 12 9a4.9 4.9 0 0 0-1.4.2L8.9 7.5C9.8 7.2 10.9 7 12 7z"
                />
              </svg>
            </button>
          </div>
        </div>

        <p
          v-if="message"
          class="settings-msg"
          :class="messageTone === 'error' ? 'is-error' : 'is-ok'"
        >
          {{ message }}
        </p>

        <a class="settings-guide-link" href="/guide">查看使用教程</a>
      </section>

      <section v-if="current.token" class="settings-section settings-devices">
        <div class="settings-field-head">
          <span class="settings-devices-title">
            已添加的设备
            <span v-if="deviceRows.length" class="settings-devices-count">{{ deviceRows.length }}</span>
          </span>
        </div>
        <p v-if="devicesLoading && !deviceRows.length" class="settings-hint">加载中…</p>
        <p v-else-if="devicesError" class="settings-msg is-error">{{ devicesError }}</p>
        <p v-else-if="!deviceRows.length" class="settings-hint">
          还没有设备。在电脑上安装客户端并填入 API Key，首次上报后会自动出现在这里。
        </p>
        <ul v-else class="settings-device-list">
          <li v-for="row in deviceRows" :key="row.id" class="settings-device">
            <span class="settings-device-icon" aria-hidden="true">
              <PlatformIcon v-if="row.platformRaw" :platform="row.platformRaw" :size="18" />
              <svg
                v-else
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <rect x="3" y="4" width="18" height="12" rx="2" />
                <path d="M8 20h8M12 16v4" />
              </svg>
            </span>
            <span class="settings-device-copy">
              <strong>{{ row.title }}</strong>
              <span>{{ row.platform || "未知平台" }}</span>
            </span>
            <span
              class="settings-device-seen"
              :class="{ 'is-online': row.online }"
              :title="row.online ? '5 分钟内有上报' : undefined"
            >
              <i aria-hidden="true" />
              {{ row.lastSeen || "—" }}
            </span>
          </li>
        </ul>
      </section>

      <section v-if="current.token" class="settings-section settings-leaderboard">
        <div class="settings-field-head">
          <span class="settings-devices-title">排行榜</span>
        </div>
        <div class="settings-switch-row">
          <span class="settings-switch-copy">
            <strong id="lb-optin-label">参与排行榜</strong>
            <span>与其他参与者比较当天和近 7 天的按键次数</span>
          </span>
          <button
            type="button"
            class="settings-switch"
            role="switch"
            :aria-checked="lbOptIn"
            aria-labelledby="lb-optin-label"
            :disabled="lbLoading || lbBusy"
            @click="changeLeaderboard({ optIn: !lbOptIn })"
          >
            <i aria-hidden="true" />
          </button>
        </div>
        <div class="settings-switch-row" :class="{ 'is-muted': !lbOptIn }">
          <span class="settings-switch-copy">
            <strong id="lb-anon-label">匿名显示</strong>
            <span>
              {{
                lbAnonymous
                  ? "榜单中显示为「匿名用户 #XXXX」，不会暴露用户名"
                  : "榜单中将公开显示你的用户名"
              }}
            </span>
          </span>
          <button
            type="button"
            class="settings-switch"
            role="switch"
            :aria-checked="lbAnonymous"
            aria-labelledby="lb-anon-label"
            :disabled="lbLoading || lbBusy"
            @click="changeLeaderboard({ anonymous: !lbAnonymous })"
          >
            <i aria-hidden="true" />
          </button>
        </div>
        <p v-if="lbError" class="settings-msg is-error">{{ lbError }}</p>
        <p v-else class="settings-hint">
          默认不参与。仅公开按键总次数，不包含具体按键内容，随时可关闭。
        </p>
      </section>

      <div class="settings-footer">
        <div class="settings-footer-secondary">
          <button
            v-if="current.token"
            type="button"
            class="text-btn settings-logout"
            @click="handleLogout"
          >
            退出登录
          </button>
        </div>
        <button type="button" class="settings-save" @click="persist">保存</button>
      </div>

      <div
        v-if="confirmRotate"
        class="settings-confirm"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="settings-confirm-title"
      >
        <div class="settings-confirm-card">
          <h3 id="settings-confirm-title">重新生成 API Key？</h3>
          <p>重新生成会使旧 Key 立刻失效，所有使用该 Key 的客户端都需改用新 Key。</p>
          <div class="settings-confirm-actions">
            <button
              type="button"
              class="settings-confirm-cancel"
              :disabled="busy"
              @click="cancelRotate"
            >
              取消
            </button>
            <button
              type="button"
              class="settings-confirm-ok"
              :disabled="busy"
              @click="confirmRotateAction"
            >
              {{ busy ? "生成中…" : "确认" }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
