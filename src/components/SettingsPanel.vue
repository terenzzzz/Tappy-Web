<script setup>
import { computed, ref, watch } from "vue";
import { fetchApiKey, humanizeError, rotateApiKey } from "../api.js";
import { API_BASE_URL } from "../config.js";
import { loadSettings, logout, saveSettings } from "../settings.js";
import { showToast } from "../toast.js";

const props = defineProps({
  open: { type: Boolean, required: true }
});

const emit = defineEmits(["close", "saved", "logout"]);

const apiKey = ref(loadSettings().apiKey);
const visible = ref(false);
const message = ref(null);
const messageTone = ref("ok");
const busy = ref(false);
const revealing = ref(false);
const confirmRotate = ref(false);

const current = computed(() => loadSettings());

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
        <div class="settings-meta-item">
          <span class="settings-meta-label">后端</span>
          <code class="settings-meta-value">{{ API_BASE_URL }}</code>
        </div>
        <div v-if="current.username" class="settings-meta-item">
          <span class="settings-meta-label">账号</span>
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
