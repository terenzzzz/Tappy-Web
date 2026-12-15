<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import {
  fetchCombos,
  fetchCounts,
  fetchHistory,
  fetchKeyHistory,
  fetchStatus,
  fetchSummary,
  formatNumber,
  offsetDay,
  probeSystemStatus,
  todayISO
} from "./api.js";
import { isLoggedIn, loadSettings, logout } from "./settings.js";
import ComboList from "./components/ComboList.vue";
import KeyboardHeatmap from "./components/KeyboardHeatmap.vue";
import SettingsPanel from "./components/SettingsPanel.vue";
import SiteFooter from "./components/SiteFooter.vue";
import ToastHost from "./components/ToastHost.vue";
import TopList from "./components/TopList.vue";
import TrendChart from "./components/TrendChart.vue";

const day = ref(todayISO());
const summary = ref(null);
const counts = ref([]);
const combos = ref([]);
const range = ref(7);
const history = ref([]);
const selectedCode = ref(null);
const keyHistory = ref([]);
const error = ref(null);
const loading = ref(true);
const status = ref(null);
const healthTone = ref("unknown");
const settingsOpen = ref(false);
const settingsTick = ref(0);
const authTick = ref(0);
const navScrolled = ref(false);

const healthLabel = computed(() => {
  switch (healthTone.value) {
    case "ok":
      return "系统正常";
    case "degraded":
      return "部分异常";
    case "down":
      return "服务异常";
    default:
      return "状态检查中";
  }
});

const needsAuth = computed(() => {
  void authTick.value;
  return !isLoggedIn();
});

const username = computed(
  () => status.value?.username || loadSettings().username
);

const usernameInitial = computed(() => {
  const name = (username.value || "").trim();
  if (!name) return "?";
  return name.charAt(0).toUpperCase();
});

watch(
  needsAuth,
  (need) => {
    if (need) window.location.replace("/login");
  },
  { immediate: true }
);

const today = computed(() => todayISO());
const isToday = computed(() => day.value === today.value);
const canGoNext = computed(() => day.value < today.value);
const dayDisplay = computed(() => {
  const [y, m, d] = day.value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const weeks = ["日", "一", "二", "三", "四", "五", "六"];
  const label = `${m}月${d}日 · 周${weeks[date.getDay()]}`;
  return isToday.value ? `${label} · 今天` : label;
});
const dateInputRef = ref(null);

function shiftDay(delta) {
  const next = offsetDay(day.value, delta);
  if (next > today.value) return;
  day.value = next;
}

function goToday() {
  day.value = today.value;
}

function onDayInput(e) {
  const value = e.target.value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
  day.value = value > today.value ? today.value : value;
}

function openDatePicker() {
  const el = dateInputRef.value;
  if (!el) return;
  if (typeof el.showPicker === "function") {
    el.showPicker();
  } else {
    el.click();
  }
}

async function load() {
  if (!isLoggedIn()) {
    loading.value = false;
    return;
  }
  try {
    error.value = null;
    const from = offsetDay(day.value, -(range.value - 1));
    const [st, s, c, comboRes, h] = await Promise.all([
      fetchStatus(),
      fetchSummary(day.value),
      fetchCounts(day.value),
      fetchCombos(day.value, 20),
      fetchHistory(from, day.value)
    ]);
    status.value = st;
    summary.value = s;
    counts.value = c.keys;
    combos.value = comboRes.combos || [];
    history.value = h.days;
    loading.value = false;
  } catch (err) {
    error.value = "无法连接服务器，请稍后重试或重新登录。";
    loading.value = false;
    console.error(err);
  }
}

async function loadKeyHistory() {
  if (selectedCode.value == null || needsAuth.value) {
    keyHistory.value = [];
    return;
  }
  const from = offsetDay(day.value, -(range.value - 1));
  try {
    const res = await fetchKeyHistory(selectedCode.value, from, day.value);
    keyHistory.value = res.days.map((d) => ({ day: d.day, total: d.count }));
  } catch {
    keyHistory.value = [];
  }
}

function handleLogout() {
  logout();
  status.value = null;
  summary.value = null;
  counts.value = [];
  combos.value = [];
  history.value = [];
  selectedCode.value = null;
  window.location.assign("/");
}

async function refreshHealthTone() {
  if (!isLoggedIn()) {
    healthTone.value = "unknown";
    return;
  }
  try {
    const probe = await probeSystemStatus();
    healthTone.value = probe.tone || "down";
  } catch {
    healthTone.value = "down";
  }
}

let pollId = 0;
let healthPollId = 0;

function updateNavScrolled() {
  navScrolled.value = window.scrollY > 12;
}

onMounted(() => {
  void load();
  void refreshHealthTone();
  updateNavScrolled();
  window.addEventListener("scroll", updateNavScrolled, { passive: true });
  pollId = window.setInterval(() => {
    if (isToday.value) void load();
  }, 5000);
  healthPollId = window.setInterval(() => {
    void refreshHealthTone();
  }, 30000);
});

onUnmounted(() => {
  window.removeEventListener("scroll", updateNavScrolled);
  window.clearInterval(pollId);
  window.clearInterval(healthPollId);
});

watch([day, range, settingsTick, authTick], () => {
  void load();
});

watch(authTick, () => {
  void refreshHealthTone();
});

watch([selectedCode, day, range, settingsTick, authTick, needsAuth], () => {
  void loadKeyHistory();
});
</script>

<template>
  <ToastHost />

  <div v-if="!needsAuth" class="app">
    <header class="topbar-shell" :class="{ 'is-scrolled': navScrolled }">
      <div class="topbar">
        <div class="topbar-brand">
          <a class="brand-row brand-link" href="/">
            <img class="brand-logo" src="/logo.png" width="28" height="28" alt="" />
            <h1 class="brand">Tappy</h1>
          </a>
        </div>
        <div class="topbar-actions">
          <a
            class="ghost-btn status-nav-btn"
            :data-tone="healthTone"
            href="/status"
            :title="healthLabel"
            :aria-label="`系统状态：${healthLabel}`"
          >
            <span class="status-nav-dot" aria-hidden="true" />
            状态
          </a>
          <button
            v-if="username"
            type="button"
            class="user-account-btn"
            :title="`${username} · 账号设置`"
            :aria-label="`${username}，打开账号设置`"
            @click="settingsOpen = true"
          >
            <span class="user-avatar" aria-hidden="true">{{ usernameInitial }}</span>
            <span class="user-account-name">{{ username }}</span>
          </button>
          <button
            v-else
            type="button"
            class="ghost-btn"
            @click="settingsOpen = true"
          >
            设置
          </button>
        </div>
      </div>
    </header>

    <div class="app-main">
    <div v-if="error" class="state-block">
      <p class="state-msg error">{{ error }}</p>
      <button type="button" class="retry-btn" @click="load">重试连接</button>
      <button
        type="button"
        class="text-btn"
        style="margin-left: 12px"
        @click="settingsOpen = true"
      >
        打开设置
      </button>
    </div>

    <p v-if="loading && !error" class="state-msg">加载中…</p>

    <div v-if="!loading && !error && status?.error" class="state-block">
      <p class="state-msg error">{{ status.error }}</p>
    </div>

    <template v-if="!loading && !error">
      <section class="hero">
        <div class="hero-top">
          <div class="date-controls">
            <div class="date-nav" role="group" aria-label="查询日期">
              <button
                type="button"
                class="date-nav-btn"
                aria-label="前一天"
                @click="shiftDay(-1)"
              >
                <span class="date-nav-chevron" aria-hidden="true">‹</span>
              </button>
              <button
                type="button"
                class="date-pill"
                :aria-label="`选择日期，当前 ${day}`"
                @click="openDatePicker"
              >
                <span class="date-pill-text">{{ dayDisplay }}</span>
                <input
                  ref="dateInputRef"
                  class="date-input-hidden"
                  type="date"
                  :value="day"
                  :max="today"
                  tabindex="-1"
                  aria-hidden="true"
                  @change="onDayInput"
                  @click.stop
                />
              </button>
              <button
                type="button"
                class="date-nav-btn"
                aria-label="后一天"
                :disabled="!canGoNext"
                @click="shiftDay(1)"
              >
                <span class="date-nav-chevron" aria-hidden="true">›</span>
              </button>
            </div>
            <button
              v-if="!isToday"
              type="button"
              class="date-today-btn"
              @click="goToday"
            >
              回到今天
            </button>
          </div>
        </div>
        <p class="hero-value">{{ formatNumber(summary?.total ?? 0) }}</p>
      </section>

      <section class="section">
        <div class="section-header">
          <h2 class="section-title">键盘热力图</h2>
        </div>
        <KeyboardHeatmap
          :counts="counts"
          :selected-code="selectedCode"
          @select="(code) => (selectedCode = code)"
        />
      </section>

      <section class="section">
        <div class="section-header">
          <h2 class="section-title">最常用按键</h2>
        </div>
        <TopList :items="summary?.top ?? []" />
      </section>

      <section class="section">
        <div class="section-header">
          <h2 class="section-title">组合键</h2>
        </div>
        <ComboList :items="combos" />
      </section>

      <section class="section">
        <div class="section-header">
          <h2 class="section-title">
            {{ selectedCode == null ? "每日趋势" : "单键趋势" }}
          </h2>
          <div class="segmented" role="group" aria-label="时间范围">
            <button type="button" :aria-pressed="range === 7" @click="range = 7">
              7 天
            </button>
            <button type="button" :aria-pressed="range === 30" @click="range = 30">
              30 天
            </button>
          </div>
        </div>
        <TrendChart
          :points="selectedCode == null ? history : keyHistory"
          :range-days="range"
          :to="day"
        />
      </section>
    </template>

    <SettingsPanel
      :open="settingsOpen"
      @close="settingsOpen = false"
      @saved="
        () => {
          settingsTick += 1;
          settingsOpen = false;
          loading = true;
        }
      "
      @logout="
        () => {
          settingsOpen = false;
          handleLogout();
        }
      "
    />

    <SiteFooter />
    </div>
  </div>
</template>
