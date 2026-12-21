<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import {
  fetchCombos,
  fetchCounts,
  fetchDevices,
  fetchHistory,
  fetchMouse,
  fetchMouseHistory,
  fetchStatus,
  fetchSummary,
  formatNumber,
  offsetDay,
  probeSystemStatus,
  todayISO
} from "./api.js";
import {
  isLoggedIn,
  loadDashboardView,
  loadSelectedDeviceId,
  loadSettings,
  logout,
  saveDashboardView,
  saveSelectedDeviceId
} from "./settings.js";
import ComboList from "./components/ComboList.vue";
import AnimatedNumber from "./components/AnimatedNumber.vue";
import DashboardSkeleton from "./components/DashboardSkeleton.vue";
import DeviceSelect from "./components/DeviceSelect.vue";
import { deviceTitle, platformLabel } from "./devices.js";
import { exportConfiguredReport } from "./exportReport.js";
import ExportReportDialog from "./components/ExportReportDialog.vue";
import KeyboardHeatmap from "./components/KeyboardHeatmap.vue";
import MouseHeatmap from "./components/MouseHeatmap.vue";
import MouseStats from "./components/MouseStats.vue";
import { detectBrowserPlatform, normalizePlatform } from "./keyboardLayout.js";
import PlatformIcon from "./components/PlatformIcon.vue";
import SettingsPanel from "./components/SettingsPanel.vue";
import SiteFooter from "./components/SiteFooter.vue";
import ThemeToggle from "./components/ThemeToggle.vue";
import ToastHost from "./components/ToastHost.vue";
import TopList from "./components/TopList.vue";
import TrendChart from "./components/TrendChart.vue";
import { showToast } from "./toast.js";

const day = ref(todayISO());
const summary = ref(null);
const counts = ref([]);
const combos = ref([]);
const range = ref(7);
const history = ref([]);
const mouse = ref(null);
const mouseHistory = ref([]);
const error = ref(null);
const loading = ref(true);
/** In-place refresh (date / device / range) — keeps shell visible. */
const refreshing = ref(false);
let loadSeq = 0;
const status = ref(null);
const healthTone = ref("unknown");
const settingsOpen = ref(false);
const settingsTick = ref(0);
const authTick = ref(0);
const navScrolled = ref(false);
const devices = ref([]);
const deviceTotals = ref([]);
const selectedDevice = ref(loadSelectedDeviceId());
/** Which input device the dashboard shows: "keyboard" | "mouse". */
const view = ref(loadDashboardView());
const isMouseView = computed(() => view.value === "mouse");
const exportOpen = ref(false);
const exporting = ref(false);
const exportProgress = ref(0);
const exportProgressLabel = ref("");
const DASH_CACHE_KEY = "tappy.dashboard.cache.v1";

function setView(next) {
  if (view.value === next) return;
  view.value = next;
  saveDashboardView(next);
}

const DEVICE_SHARE_COLORS = [
  "var(--accent)",
  "color-mix(in srgb, var(--accent) 58%, #1d1d1f)",
  "color-mix(in srgb, var(--accent) 42%, #86868b)",
  "color-mix(in srgb, var(--accent) 70%, #ffffff)",
  "color-mix(in srgb, var(--accent) 35%, #5ac8fa)"
];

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

function deviceLabel(device) {
  if (!device) return "全部设备";
  const name = (device.deviceName || "").trim();
  const platform = platformLabel(device.platform);
  if (name && platform) return `${name} · ${platform}`;
  if (name) return name;
  if (device.deviceId === "default") return "未知设备";
  if (platform) return `${device.deviceId} · ${platform}`;
  return device.deviceId;
}

const selectedDeviceMeta = computed(() =>
  devices.value.find((d) => d.deviceId === selectedDevice.value) || null
);

/** Keyboard layout follows the selected device; for "all devices" use the shared
 * platform if every device agrees, otherwise the browser's own platform. */
const keyboardPlatform = computed(() => {
  if (selectedDevice.value) {
    const p = normalizePlatform(selectedDeviceMeta.value?.platform);
    if (p) return p;
  } else {
    const set = new Set(devices.value.map((d) => normalizePlatform(d.platform)));
    if (set.size === 1 && set.values().next().value) return set.values().next().value;
  }
  return detectBrowserPlatform();
});

const heroCountLabel = computed(() => {
  const unit = isMouseView.value ? "鼠标点击" : "按键次数";
  if (!selectedDevice.value) return `全部设备 · ${unit}`;
  return `${deviceLabel(selectedDeviceMeta.value || { deviceId: selectedDevice.value })} · ${unit}`;
});

const heroValue = computed(() =>
  isMouseView.value ? mouse.value?.clicks?.total ?? 0 : summary.value?.total ?? 0
);

const deviceOptions = computed(() =>
  devices.value.map((d) => ({
    value: d.deviceId,
    title: deviceTitle(d),
    platform: platformLabel(d.platform),
    platformRaw: String(d.platform || "")
  }))
);

const deviceCount = computed(() => devices.value.length);

const showDeviceFilter = computed(() => devices.value.length > 0);

function shortDeviceName(device) {
  if (!device) return "设备";
  const name = (device.deviceName || "").trim();
  if (name) return name;
  const platform = (device.platform || "").trim();
  if (platform) return platform;
  if (device.deviceId === "default") return "未知设备";
  return device.deviceId.length > 12
    ? `${device.deviceId.slice(0, 10)}…`
    : device.deviceId;
}

const deviceShareSegments = computed(() => {
  const source = isMouseView.value
    ? (Array.isArray(mouse.value?.byDevice) ? mouse.value.byDevice : []).map((row) => ({
        deviceId: row.deviceId,
        total: row.clicks
      }))
    : deviceTotals.value;
  const rows = source
    .map((row, index) => {
      const meta =
        devices.value.find((d) => d.deviceId === row.deviceId) || {
          deviceId: row.deviceId
        };
      return {
        deviceId: row.deviceId,
        name: deviceTitle(meta),
        platform: platformLabel(meta.platform),
        platformRaw: String(meta.platform || ""),
        total: Number(row.total) || 0,
        color: DEVICE_SHARE_COLORS[index % DEVICE_SHARE_COLORS.length]
      };
    })
    .filter((row) => row.total > 0)
    .sort((a, b) => b.total - a.total);

  const all = rows.reduce((sum, row) => sum + row.total, 0);
  if (all <= 0) return [];

  return rows.map((row, index) => ({
    ...row,
    color: DEVICE_SHARE_COLORS[index % DEVICE_SHARE_COLORS.length],
    share: row.total / all,
    percent: Math.round((row.total / all) * 100)
  }));
});

const showDeviceShare = computed(
  () => !selectedDevice.value && deviceShareSegments.value.length > 0
);

function selectDeviceFromShare(deviceId) {
  const value = String(deviceId || "").trim();
  selectedDevice.value = value;
  saveSelectedDeviceId(value);
}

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

function openExportDialog() {
  if (loading.value || refreshing.value || error.value || exporting.value) return;
  exportOpen.value = true;
}

async function confirmExport(config) {
  if (exporting.value) return;
  exporting.value = true;
  exportProgress.value = 0;
  exportProgressLabel.value = "准备中…";
  try {
    await exportConfiguredReport(
      {
        from: config.from,
        to: config.to,
        view: config.view,
        deviceId: config.deviceId || "",
        username: username.value || "",
        devices: devices.value
      },
      ({ progress, label }) => {
        exportProgress.value = Math.max(
          exportProgress.value,
          Math.min(100, Number(progress) || 0)
        );
        if (label) exportProgressLabel.value = label;
      }
    );
    exportOpen.value = false;
    showToast("报告已导出");
  } catch (err) {
    console.error(err);
    showToast("导出失败，请重试");
  } finally {
    exporting.value = false;
    exportProgress.value = 0;
    exportProgressLabel.value = "";
  }
}

function readDashboardCache() {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(DASH_CACHE_KEY) || "null");
    if (!parsed || typeof parsed !== "object") return null;
    if ((parsed.username || "") !== (loadSettings().username || "")) return null;
    if (parsed.day !== day.value || parsed.range !== range.value) return null;
    if ((parsed.deviceId || "") !== (selectedDevice.value || "")) return null;
    if (!parsed.summary) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeDashboardCache() {
  try {
    sessionStorage.setItem(
      DASH_CACHE_KEY,
      JSON.stringify({
        username: loadSettings().username || "",
        day: day.value,
        range: range.value,
        deviceId: selectedDevice.value || "",
        status: status.value,
        summary: summary.value,
        counts: counts.value,
        combos: combos.value,
        history: history.value,
        mouse: mouse.value,
        mouseHistory: mouseHistory.value,
        devices: devices.value,
        deviceTotals: deviceTotals.value
      })
    );
  } catch {
    // Ignore quota / private-mode failures; live data still renders.
  }
}

function restoreDashboardCache() {
  const cached = readDashboardCache();
  if (!cached) return false;
  status.value = cached.status || null;
  summary.value = cached.summary;
  counts.value = Array.isArray(cached.counts) ? cached.counts : [];
  combos.value = Array.isArray(cached.combos) ? cached.combos : [];
  history.value = Array.isArray(cached.history) ? cached.history : [];
  mouse.value = cached.mouse || null;
  mouseHistory.value = Array.isArray(cached.mouseHistory) ? cached.mouseHistory : [];
  devices.value = Array.isArray(cached.devices) ? cached.devices : [];
  deviceTotals.value = Array.isArray(cached.deviceTotals) ? cached.deviceTotals : [];
  loading.value = false;
  return true;
}

async function loadDevices() {
  if (!isLoggedIn()) {
    devices.value = [];
    return;
  }
  try {
    const res = await fetchDevices();
    const list = Array.isArray(res.devices) ? res.devices : [];
    devices.value = list;
    if (
      selectedDevice.value &&
      !list.some((d) => d.deviceId === selectedDevice.value)
    ) {
      selectedDevice.value = "";
      saveSelectedDeviceId("");
    }
  } catch {
    // Keep any restored device list so the filter does not disappear on a blip.
  }
}

async function load({ quiet = false } = {}) {
  if (!isLoggedIn()) {
    loading.value = false;
    refreshing.value = false;
    return;
  }
  const seq = ++loadSeq;
  if (!quiet) {
    if (loading.value) {
      // Initial full-page load already showing the dashboard skeleton.
    } else {
      refreshing.value = true;
    }
  }
  try {
    error.value = null;
    const deviceId = selectedDevice.value || undefined;
    const from = offsetDay(day.value, -(range.value - 1));
    const [st, s, c, comboRes, h, m, mh] = await Promise.all([
      fetchStatus(),
      fetchSummary(day.value, deviceId),
      fetchCounts(day.value, deviceId),
      fetchCombos(day.value, 20, deviceId),
      fetchHistory(from, day.value, deviceId),
      // Mouse stats are optional: an older backend must not break the dashboard.
      fetchMouse(day.value, deviceId).catch(() => null),
      fetchMouseHistory(from, day.value, deviceId).catch(() => null)
    ]);
    if (seq !== loadSeq) return;
    status.value = st;
    summary.value = s;
    counts.value = c.keys;
    combos.value = comboRes.combos || [];
    history.value = h.days;
    mouse.value = m;
    mouseHistory.value = Array.isArray(mh?.days)
      ? mh.days.map((d) => ({ day: d.day, total: d.clicks }))
      : [];
    deviceTotals.value = Array.isArray(s.byDevice) ? s.byDevice : [];
    writeDashboardCache();
  } catch (err) {
    if (seq !== loadSeq) return;
    error.value = "无法连接服务器，请稍后重试或重新登录。";
    console.error(err);
  } finally {
    if (seq !== loadSeq) return;
    loading.value = false;
    refreshing.value = false;
  }
}

function handleLogout() {
  try {
    sessionStorage.removeItem(DASH_CACHE_KEY);
  } catch {
    // Ignore storage access issues during logout.
  }
  logout();
  status.value = null;
  summary.value = null;
  counts.value = [];
  combos.value = [];
  history.value = [];
  mouse.value = null;
  mouseHistory.value = [];
  devices.value = [];
  deviceTotals.value = [];
  selectedDevice.value = "";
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
  void Promise.all([loadDevices(), load({ quiet: restoredOnBoot })]);
  void refreshHealthTone();
  updateNavScrolled();
  window.addEventListener("scroll", updateNavScrolled, { passive: true });
  pollId = window.setInterval(() => {
    if (isToday.value) {
      void loadDevices();
      void load({ quiet: true });
    }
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

watch([day, range, selectedDevice, settingsTick, authTick], () => {
  void load();
});

watch(authTick, () => {
  void loadDevices();
  void refreshHealthTone();
});

watch(settingsTick, () => {
  void loadDevices();
});

const restoredOnBoot = restoreDashboardCache();

</script>

<template>
  <ToastHost />

  <div v-if="!needsAuth" class="app">
    <header class="topbar-shell" :class="{ 'is-scrolled': navScrolled }">
      <div class="topbar">
        <div class="topbar-brand">
          <a class="brand-row brand-link" href="/">
            <img class="brand-logo" src="/logo.png" width="28" height="28" alt="Tappy" />
            <span class="brand">Tappy</span>
          </a>
        </div>
        <div class="topbar-actions">
          <a class="ghost-btn" href="/leaderboard">排行榜</a>
          <a
            class="ghost-btn status-nav-btn"
            :data-tone="healthTone"
            href="/status"
            :title="healthLabel"
            :aria-label="`系统状态：${healthLabel}`"
          >
            <span class="status-nav-dot" aria-hidden="true" />
            <span class="status-nav-text">状态</span>
          </a>
          <ThemeToggle />
          <button
            v-if="username"
            type="button"
            class="user-account-btn"
            :title="deviceCount ? `${username} · ${deviceCount} 台设备 · 账号设置` : `${username} · 账号设置`"
            :aria-label="deviceCount ? `${username}，${deviceCount} 台设备，打开账号设置` : `${username}，打开账号设置`"
            @click="settingsOpen = true"
          >
            <span class="user-avatar" aria-hidden="true">{{ usernameInitial }}</span>
            <span class="user-account-name">{{ username }}</span>
            <span v-if="deviceCount" class="user-device-count" aria-hidden="true">
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <rect x="3" y="4" width="18" height="12" rx="2" />
                <path d="M8 20h8M12 16v4" />
              </svg>
              {{ deviceCount }}
            </span>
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
      <h1 class="visually-hidden">仪表盘</h1>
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

    <div v-if="!loading && !error && status?.error" class="state-block">
      <p class="state-msg error">{{ status.error }}</p>
    </div>

    <section v-if="!error" class="hero">
        <div class="date-controls">
          <div class="date-nav-group">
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
          <div class="segmented view-switch" role="group" aria-label="输入设备">
            <button type="button" :aria-pressed="!isMouseView" @click="setView('keyboard')">
              键盘
            </button>
            <button type="button" :aria-pressed="isMouseView" @click="setView('mouse')">
              鼠标
            </button>
          </div>
          <DeviceSelect
            v-if="showDeviceFilter"
            :model-value="selectedDevice"
            :options="deviceOptions"
            @update:model-value="selectDeviceFromShare"
          />
          <button
            type="button"
            class="export-report-btn"
            :disabled="exporting || refreshing || loading"
            title="导出带 Tappy 水印的报告图片"
            @click="openExportDialog"
          >
            <svg
              class="export-report-icon"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M12 3v12" />
              <path d="m7 10 5 5 5-5" />
              <path d="M5 19h14" />
            </svg>
            导出报告
          </button>
        </div>
    </section>

    <DashboardSkeleton v-if="loading && !error" />

    <template v-if="!loading && !error">
      <div
        class="dashboard-body"
        :class="{ 'is-refreshing': refreshing }"
        :aria-busy="refreshing ? 'true' : undefined"
      >
        <div
          v-if="refreshing"
          class="dashboard-refresh"
          role="status"
          aria-live="polite"
          aria-label="加载中"
        >
          <span class="dashboard-spinner" aria-hidden="true" />
        </div>

        <div class="dashboard-body-inner">
          <div class="hero-stat">
            <span class="hero-label">{{ heroCountLabel }}</span>
            <p class="hero-value"><AnimatedNumber :value="heroValue" /></p>
            <ul v-if="showDeviceShare" class="device-share-list">
              <li v-for="segment in deviceShareSegments" :key="segment.deviceId">
                <button
                  type="button"
                  class="device-share-row"
                  :title="`${segment.name} · ${formatNumber(segment.total)}（${segment.percent}%）`"
                  :aria-label="`查看 ${segment.name}，${formatNumber(segment.total)} 次，占 ${segment.percent}%`"
                  @click="selectDeviceFromShare(segment.deviceId)"
                >
                  <span class="device-share-copy">
                    <strong>{{ segment.name }}</strong>
                    <span v-if="segment.platform" class="device-platform">
                      <PlatformIcon :platform="segment.platformRaw" />
                      {{ segment.platform }}
                    </span>
                  </span>
                  <span
                    class="device-share-track"
                    :style="{ '--p': String(segment.share) }"
                    aria-hidden="true"
                  />
                  <span class="device-share-count">
                    <AnimatedNumber :value="segment.total" />
                  </span>
                </button>
              </li>
            </ul>
          </div>

          <template v-if="!isMouseView">
            <section class="section">
              <div class="section-header">
                <div class="section-heading">
                  <span class="section-eyebrow"><i>01</i>Heatmap</span>
                  <h2 class="section-title">键盘热力图</h2>
                </div>
              </div>
              <KeyboardHeatmap
                :counts="counts"
                :platform="keyboardPlatform"
              />
            </section>

            <section class="section">
              <div class="section-header">
                <div class="section-heading">
                  <span class="section-eyebrow"><i>02</i>Top Keys</span>
                  <h2 class="section-title">最常用按键</h2>
                </div>
              </div>
              <TopList :items="summary?.top ?? []" />
            </section>

            <section class="section">
              <div class="section-header">
                <div class="section-heading">
                  <span class="section-eyebrow"><i>03</i>Combos</span>
                  <h2 class="section-title">组合键</h2>
                </div>
              </div>
              <ComboList :items="combos" />
            </section>

            <section class="section">
              <div class="section-header">
                <div class="section-heading">
                  <span class="section-eyebrow"><i>04</i>Trend</span>
                  <h2 class="section-title">每日趋势</h2>
                </div>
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
                :points="history"
                :range-days="range"
                :to="day"
                aria-label="每日按键趋势"
              />
            </section>
          </template>

          <template v-else>
            <section class="section">
              <div class="section-header">
                <div class="section-heading">
                  <span class="section-eyebrow"><i>01</i>Heatmap</span>
                  <h2 class="section-title">鼠标热力图</h2>
                </div>
              </div>
              <MouseHeatmap :data="mouse" />
            </section>

            <section class="section">
              <div class="section-header">
                <div class="section-heading">
                  <span class="section-eyebrow"><i>02</i>Mouse</span>
                  <h2 class="section-title">鼠标统计</h2>
                </div>
              </div>
              <MouseStats :data="mouse" :history="mouseHistory" :day="day" />
            </section>

            <section class="section">
              <div class="section-header">
                <div class="section-heading">
                  <span class="section-eyebrow"><i>03</i>Trend</span>
                  <h2 class="section-title">点击趋势</h2>
                </div>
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
                :points="mouseHistory"
                :range-days="range"
                :to="day"
                aria-label="鼠标点击趋势"
              />
            </section>
          </template>
        </div>
      </div>
    </template>

    <ExportReportDialog
      :open="exportOpen"
      :progress="exportProgress"
      :progress-label="exportProgressLabel"
      :day="day"
      :view="view"
      :device-id="selectedDevice"
      :devices="deviceOptions"
      :busy="exporting"
      @close="exportOpen = false"
      @confirm="confirmExport"
    />

    <SettingsPanel
      :open="settingsOpen"
      @close="settingsOpen = false"
      @saved="
        () => {
          settingsTick += 1;
          settingsOpen = false;
          refreshing = true;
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
