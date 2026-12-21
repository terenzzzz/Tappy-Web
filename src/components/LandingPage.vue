<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { formatNumber, offsetDay, probeSystemStatus, todayISO } from "../api.js";
import { renderReportBlob } from "../exportReport.js";
import { loadReleases, releases } from "../releases.js";
import { isLoggedIn } from "../settings.js";
import AnimatedNumber from "./AnimatedNumber.vue";
import ComboList from "./ComboList.vue";
import KeyboardHeatmap from "./KeyboardHeatmap.vue";
import MouseFigure from "./MouseFigure.vue";
import MouseHeatmap from "./MouseHeatmap.vue";
import MouseStats from "./MouseStats.vue";
import { detectBrowserPlatform } from "../keyboardLayout.js";
import { buildMouseParts } from "../mouseParts.js";
import PlatformIcon from "./PlatformIcon.vue";
import GithubIcon from "./GithubIcon.vue";
import SiteFooter from "./SiteFooter.vue";
import ThemeToggle from "./ThemeToggle.vue";
import TopList from "./TopList.vue";
import TrendChart from "./TrendChart.vue";

// Heatmap preview defaults to the visitor's own OS layout (macOS / Windows / Linux).
const demoKeyboardPlatform = ref(detectBrowserPlatform() || "macos");

const demoCounts = [
  { keyCode: 0, count: 920 },
  { keyCode: 1, count: 860 },
  { keyCode: 2, count: 740 },
  { keyCode: 3, count: 610 },
  { keyCode: 4, count: 480 },
  { keyCode: 5, count: 420 },
  { keyCode: 6, count: 260 },
  { keyCode: 7, count: 310 },
  { keyCode: 8, count: 180 },
  { keyCode: 9, count: 220 },
  { keyCode: 11, count: 150 },
  { keyCode: 12, count: 340 },
  { keyCode: 13, count: 980 },
  { keyCode: 14, count: 820 },
  { keyCode: 15, count: 520 },
  { keyCode: 16, count: 290 },
  { keyCode: 17, count: 580 },
  { keyCode: 31, count: 450 },
  { keyCode: 32, count: 390 },
  { keyCode: 34, count: 540 },
  { keyCode: 35, count: 320 },
  { keyCode: 37, count: 360 },
  { keyCode: 38, count: 780 },
  { keyCode: 40, count: 640 },
  { keyCode: 45, count: 280 },
  { keyCode: 46, count: 350 },
  { keyCode: 47, count: 190 },
  { keyCode: 49, count: 1120 },
  { keyCode: 36, count: 460 },
  { keyCode: 48, count: 210 },
  { keyCode: 51, count: 330 },
  { keyCode: 55, count: 400 },
  { keyCode: 58, count: 240 },
  { keyCode: 59, count: 270 },
  { keyCode: 60, count: 160 },
  { keyCode: 61, count: 140 },
  { keyCode: 18, count: 120 },
  { keyCode: 19, count: 130 },
  { keyCode: 20, count: 110 }
];

const demoTopKeys = [
  { keyCode: 49, keyName: "Space", count: 1120 },
  { keyCode: 13, keyName: "W", count: 980 },
  { keyCode: 0, keyName: "A", count: 920 },
  { keyCode: 1, keyName: "S", count: 860 },
  { keyCode: 14, keyName: "E", count: 820 },
  { keyCode: 38, keyName: "J", count: 780 }
];

const demoCombos = [
  { comboId: "cmd-c", comboName: "⌘ C", count: 186 },
  { comboId: "cmd-v", comboName: "⌘ V", count: 172 },
  { comboId: "cmd-z", comboName: "⌘ Z", count: 128 },
  { comboId: "cmd-s", comboName: "⌘ S", count: 96 },
  { comboId: "cmd-tab", comboName: "⌘ Tab", count: 84 },
  { comboId: "opt-space", comboName: "⌥ Space", count: 61 }
];

const demoDevices = [
  {
    id: "all",
    name: "全部设备",
    platform: "合计",
    total: 16670,
    share: 1,
    topKey: "Space"
  },
  {
    id: "mac",
    name: "MacBook Pro",
    platform: "macOS",
    total: 9820,
    share: 9820 / 16670,
    topKey: "Space"
  },
  {
    id: "win",
    name: "Windows PC",
    platform: "Windows",
    total: 6850,
    share: 6850 / 16670,
    topKey: "Enter"
  }
];

const demoDeviceBreakdown = demoDevices.filter((item) => item.id !== "all");
const demoActiveDevice = ref("all");
const demoActiveDeviceMeta = computed(
  () => demoDevices.find((item) => item.id === demoActiveDevice.value) || demoDevices[0]
);

const demoTrendTo = todayISO();
const demoTrendPoints = [0, 1, 2, 3, 4, 5, 6].map((offset, index) => ({
  day: offsetDay(demoTrendTo, offset - 6),
  total: [9800, 11240, 10480, 12660, 11820, 13140, 16670][index]
}));
const demoTrendSum = demoTrendPoints.reduce((sum, item) => sum + item.total, 0);
const demoTrendPeak = Math.max(...demoTrendPoints.map((item) => item.total));

const demoMouse = {
  clicks: {
    left: 1240,
    right: 210,
    middle: 36,
    back: 128,
    forward: 57,
    other: 0,
    double: 94,
    total: 1671
  },
  scroll: { up: 2860, down: 3420, total: 6280 },
  distancePx: 2150000
};
const demoMouseClicks = [980, 1120, 1050, 1260, 1190, 1420, 1671];
const demoMouseTrendPoints = demoTrendPoints.map((point, index) => ({
  day: point.day,
  total: demoMouseClicks[index]
}));

const demoMouseAllDelta = Math.round(
  ((demoMouseClicks[demoMouseClicks.length - 1] - demoMouseClicks[demoMouseClicks.length - 2]) /
    demoMouseClicks[demoMouseClicks.length - 2]) *
    100
);

// Per-device mouse data for the banner card (the two devices add up to `demoMouse`).
const demoMouseByDevice = {
  all: { ...demoMouse, delta: demoMouseAllDelta },
  mac: {
    clicks: {
      left: 720,
      right: 130,
      middle: 14,
      back: 48,
      forward: 19,
      other: 0,
      double: 52,
      total: 931
    },
    scroll: { up: 1760, down: 2040, total: 3800 },
    distancePx: 1180000,
    delta: 12
  },
  win: {
    clicks: {
      left: 520,
      right: 80,
      middle: 22,
      back: 80,
      forward: 38,
      other: 0,
      double: 42,
      total: 740
    },
    scroll: { up: 1100, down: 1380, total: 2480 },
    distancePx: 970000,
    delta: 26
  }
};

// Banner card follows the active device (same 96 dpi estimate as the dashboard's mouse stats).
const demoActiveMouse = computed(
  () => demoMouseByDevice[demoActiveDevice.value] || demoMouseByDevice.all
);
const demoActiveMouseParts = computed(() => buildMouseParts(demoActiveMouse.value));
const demoMouseDelta = computed(() => demoActiveMouse.value.delta);
const demoMouseMeters = computed(() =>
  Math.round((demoActiveMouse.value.distancePx * 0.0254) / 96)
);
const demoMouseSideClicks = computed(
  () => demoActiveMouse.value.clicks.back + demoActiveMouse.value.clicks.forward
);

const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];

function demoDayParts(day) {
  const [y, m, d] = day.split("-").map(Number);
  return { m, d, weekday: WEEKDAYS[new Date(y, m - 1, d).getDay()] };
}

const demoFilterIndex = ref(demoTrendPoints.length - 1);
const demoFilterDevice = ref("all");
const demoFilterDeviceMeta = computed(
  () => demoDevices.find((item) => item.id === demoFilterDevice.value) || demoDevices[0]
);
const demoFilterBars = computed(() =>
  demoTrendPoints.map((point, index) => {
    const total = Math.round(point.total * demoFilterDeviceMeta.value.share);
    return {
      day: point.day,
      weekday: demoDayParts(point.day).weekday,
      total,
      height: total / demoTrendPeak,
      active: index === demoFilterIndex.value
    };
  })
);
const demoFilterActive = computed(() => demoFilterBars.value[demoFilterIndex.value]);

const demoFilterHover = ref(-1);

const demoFilterChart = computed(() => {
  const width = 560;
  const height = 170;
  const padT = 34;
  const padB = 12;
  const plotH = height - padT - padB;
  const colW = width / demoFilterBars.value.length;
  const focusIndex = demoFilterHover.value >= 0 ? demoFilterHover.value : demoFilterIndex.value;
  const coords = demoFilterBars.value.map((bar, index) => ({
    x: colW * (index + 0.5),
    y: padT + plotH - bar.height * plotH,
    active: index === focusIndex,
    total: bar.total
  }));
  const line = coords.map((c, i) => `${i === 0 ? "M" : "L"}${c.x},${c.y}`).join(" ");
  const base = padT + plotH;
  const area = `${line} L${coords[coords.length - 1].x},${base} L${coords[0].x},${base} Z`;
  const grid = [0, 0.5, 1].map((t) => padT + plotH * (1 - t));
  return { width, height, coords, line, area, grid, active: coords[focusIndex] };
});
const demoFilterDayLabel = computed(() => {
  const { m, d, weekday } = demoDayParts(demoFilterActive.value.day);
  const label = `${m}月${d}日 · 周${weekday}`;
  return demoFilterIndex.value === demoTrendPoints.length - 1 ? `${label} · 今天` : label;
});

function shiftDemoFilterDay(delta) {
  const next = demoFilterIndex.value + delta;
  if (next < 0 || next > demoTrendPoints.length - 1) return;
  demoFilterIndex.value = next;
}

const demoSpark = (() => {
  const width = 560;
  const height = 96;
  const padX = 4;
  const padY = 8;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;
  const max = Math.max(...demoTrendPoints.map((item) => item.total), 1);
  const step = demoTrendPoints.length === 1 ? 0 : plotW / (demoTrendPoints.length - 1);
  const coords = demoTrendPoints.map((item, index) => {
    const x = padX + index * step;
    const y = padY + plotH - (item.total / max) * plotH;
    return { x, y };
  });
  const line = coords.map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.y}`).join(" ");
  const area = `${line} L${coords[coords.length - 1].x},${padY + plotH} L${coords[0].x},${padY + plotH} Z`;
  return { width, height, line, area };
})();

const demoLeaderboardMouse = {
  day: [
    { name: "匿名用户 #09D4", anonymous: true, total: 3260 },
    { name: "mech_writer", anonymous: false, total: 2410 },
    { name: "匿名用户 #C21B", anonymous: true, total: 1671, isMe: true },
    { name: "keycap_ninja", anonymous: false, total: 1380 },
    { name: "匿名用户 #7F3A", anonymous: true, total: 920 }
  ],
  week: [
    { name: "mech_writer", anonymous: false, total: 21840 },
    { name: "匿名用户 #09D4", anonymous: true, total: 19560 },
    { name: "匿名用户 #C21B", anonymous: true, total: 8790, isMe: true },
    { name: "匿名用户 #7F3A", anonymous: true, total: 7230 },
    { name: "keycap_ninja", anonymous: false, total: 6410 }
  ]
};
const demoLeaderboardKeyboard = {
  day: [
    { name: "keycap_ninja", anonymous: false, total: 18420 },
    { name: "匿名用户 #7F3A", anonymous: true, total: 16980 },
    { name: "匿名用户 #C21B", anonymous: true, total: 16670, isMe: true },
    { name: "mech_writer", anonymous: false, total: 12350 },
    { name: "匿名用户 #09D4", anonymous: true, total: 9810 }
  ],
  week: [
    { name: "匿名用户 #7F3A", anonymous: true, total: 121400 },
    { name: "keycap_ninja", anonymous: false, total: 118260 },
    { name: "mech_writer", anonymous: false, total: 97530 },
    { name: "匿名用户 #C21B", anonymous: true, total: 85830, isMe: true },
    { name: "匿名用户 #09D4", anonymous: true, total: 66240 }
  ]
};
const demoLbPeriod = ref("day");
const demoLbMetric = ref("keyboard");
const demoLbRows = computed(() => {
  const source = demoLbMetric.value === "mouse" ? demoLeaderboardMouse : demoLeaderboardKeyboard;
  const rows = source[demoLbPeriod.value];
  const top = rows[0].total;
  return rows.map((row, index) => ({ ...row, rank: index + 1, share: row.total / top }));
});

const features = [
  {
    id: "heatmap",
    group: "keyboard",
    title: "键盘热力图",
    body: "一眼看到哪些键被敲得最多，输入习惯不再只靠感觉。"
  },
  {
    id: "toplist",
    group: "keyboard",
    title: "最常用按键",
    body: "按使用次数排出今日高频键，快速定位你真正依赖的输入路径。"
  },
  {
    id: "combos",
    group: "keyboard",
    title: "组合键统计",
    body: "记录快捷键与修饰键组合，帮你发现真正高频的操作路径。"
  },
  {
    id: "trend",
    group: "keyboard",
    title: "每日趋势",
    body: "按天回顾总按键量变化，对比今天和过去一周的输入节奏。"
  },
  {
    id: "mouse-heatmap",
    group: "mouse",
    title: "鼠标热力图",
    body: "画出一只鼠标：左键、右键、滚轮、前进后退侧键，哪个用得多，颜色一目了然。"
  },
  {
    id: "mouse-stats",
    group: "mouse",
    title: "数据分析",
    body: "今天鼠标走了多远、滚轮滚过多长，再和前一天比一比。"
  },
  {
    id: "mouse-trend",
    group: "mouse",
    title: "点击趋势",
    body: "按天回顾点击量变化，看看最近是键盘更忙，还是鼠标更忙。"
  },
  {
    id: "devices",
    group: "general",
    title: "多设备同步",
    body: "同一账号一把 API Key，多台电脑各自记账；网页可看合计，也能按设备筛选。"
  },
  {
    id: "filter",
    group: "general",
    title: "按日期 / 设备过滤",
    body: "切换日期回看任意一天，或只看某一台设备，热力图、高频键与趋势随之同步。"
  },
  {
    id: "export",
    group: "general",
    title: "导出报告",
    body: "选择日期范围、键盘/鼠标内容与设备，一键生成带 Tappy 水印的报告图片，方便分享。"
  },
  {
    id: "leaderboard",
    group: "general",
    title: "排行榜",
    body: "自愿加入，和其他用户比较今天或近 7 天的按键次数。默认不参与，可选匿名显示，随时退出。"
  }
];

const featureTabs = [
  { id: "keyboard", label: "键盘" },
  { id: "mouse", label: "鼠标" },
  { id: "general", label: "数据与排行" }
];

function tabForHash(hash) {
  const feature = features.find((item) => item.id === hash);
  return feature ? feature.group : "keyboard";
}

const activeTab = ref(
  tabForHash(typeof window === "undefined" ? "" : window.location.hash.replace(/^#/, ""))
);
function featureIndexInGroup(item) {
  return features
    .filter((feature) => feature.group === item.group)
    .findIndex((feature) => feature.id === item.id);
}
const INTERACTIVE_FEATURES = ["devices", "filter", "export", "heatmap", "mouse-heatmap", "leaderboard"];

const demoExportRanges = [
  { id: "today", label: "今天" },
  { id: "7", label: "近 7 天" },
  { id: "30", label: "近 30 天" }
];
const demoExportContents = [
  { id: "both", label: "键盘 + 鼠标" },
  { id: "keyboard", label: "键盘" },
  { id: "mouse", label: "鼠标" }
];
const demoExportRange = ref("7");
const demoExportContent = ref("both");
const demoExportPreview = computed(() => {
  const range = demoExportRange.value;
  const content = demoExportContent.value;
  const keyToday = demoDevices[0].total;
  const mouseToday = demoMouse.clicks.total;
  const keyWeek = demoTrendSum;
  const mouseWeek = demoMouseClicks.reduce((sum, n) => sum + n, 0);
  // Rough 30-day stand-in from the 7-day demo series (landing preview only).
  const keyMonth = Math.round(keyWeek * (30 / 7));
  const mouseMonth = Math.round(mouseWeek * (30 / 7));
  const keys = range === "today" ? keyToday : range === "7" ? keyWeek : keyMonth;
  const clicks = range === "today" ? mouseToday : range === "7" ? mouseWeek : mouseMonth;
  const dayLabel =
    range === "today" ? "今天" : range === "7" ? "近 7 天" : "近 30 天";
  const title =
    content === "mouse" ? "鼠标报告" : content === "keyboard" ? "键盘报告" : "综合报告";
  const hint =
    range === "today"
      ? "将导出今天的报告图片"
      : `将导出${dayLabel}的汇总报告`;
  return {
    title,
    subtitle: `${title} · 全部设备`,
    dayLabel,
    hint,
    showKeys: content !== "mouse",
    showMouse: content !== "keyboard",
    keys,
    clicks
  };
});

/** Demo report header username (matches export PNG promo assets). */
const demoExportUsername = "Terenzzzz";

const demoExportDialogOpen = ref(false);
const demoExportImageUrl = ref("");
const demoExportBusy = ref(false);
const demoExportError = ref("");

function scaleMouseDemo(mouse, scale) {
  const scaleBag = (obj) =>
    Object.fromEntries(
      Object.entries(obj).map(([key, value]) => [key, Math.round(Number(value) * scale)])
    );
  return {
    clicks: scaleBag(mouse.clicks),
    scroll: scaleBag(mouse.scroll),
    distancePx: Math.round(mouse.distancePx * scale)
  };
}

function buildDemoExportPayload() {
  const to = demoTrendTo;
  const from = offsetDay(to, -6);
  const [, fm, fd] = from.split("-").map(Number);
  const [, tm, td] = to.split("-").map(Number);
  const keyWeek = demoTrendSum;
  const mouseWeek = demoMouseClicks.reduce((sum, n) => sum + n, 0);
  const keyScale = keyWeek / Math.max(demoDevices[0].total, 1);
  const mouseScale = mouseWeek / Math.max(demoMouse.clicks.total, 1);
  const macKeyShare = demoDevices[1].share;
  const winKeyShare = demoDevices[2].share;
  const macMouseShare = demoMouseByDevice.mac.clicks.total / demoMouse.clicks.total;
  const winMouseShare = demoMouseByDevice.win.clicks.total / demoMouse.clicks.total;
  const macKeys = Math.round(keyWeek * macKeyShare);
  const winKeys = Math.max(0, keyWeek - macKeys);
  const macClicks = Math.round(mouseWeek * macMouseShare);
  const winClicks = Math.max(0, mouseWeek - macClicks);

  return {
    view: "both",
    from,
    to,
    day: `${from}_${to}`,
    dayDisplay: `${fm}月${fd}日 — ${tm}月${td}日 · 7 天`,
    username: demoExportUsername,
    deviceLabel: "全部设备",
    keyboardTotal: keyWeek,
    mouseTotal: mouseWeek,
    total: keyWeek + mouseWeek,
    topKeys: demoTopKeys.map((item) => ({
      ...item,
      count: Math.round(item.count * keyScale)
    })),
    combos: demoCombos.map((item) => ({
      ...item,
      count: Math.round(item.count * keyScale)
    })),
    keyCounts: demoCounts.map((item) => ({
      ...item,
      count: Math.round(item.count * keyScale)
    })),
    platform: demoKeyboardPlatform.value || "macos",
    mouse: scaleMouseDemo(demoMouse, mouseScale),
    deviceShareGroups: [
      {
        title: "按键",
        items: [
          {
            name: "MacBook Pro",
            platform: "macOS",
            platformRaw: "macos",
            total: macKeys,
            share: macKeyShare,
            percent: Math.round(macKeyShare * 100)
          },
          {
            name: "Windows PC",
            platform: "Windows",
            platformRaw: "windows",
            total: winKeys,
            share: winKeyShare,
            percent: Math.round(winKeyShare * 100)
          }
        ]
      },
      {
        title: "鼠标",
        items: [
          {
            name: "MacBook Pro",
            platform: "macOS",
            platformRaw: "macos",
            total: macClicks,
            share: macMouseShare,
            percent: Math.round(macMouseShare * 100)
          },
          {
            name: "Windows PC",
            platform: "Windows",
            platformRaw: "windows",
            total: winClicks,
            share: winMouseShare,
            percent: Math.round(winMouseShare * 100)
          }
        ]
      }
    ],
    trendSeries: demoTrendPoints.map((point, index) => ({
      day: point.day,
      keyboard: point.total,
      mouse: demoMouseClicks[index] || 0
    }))
  };
}

async function openDemoExportDialog() {
  demoExportDialogOpen.value = true;
  demoExportError.value = "";
  if (demoExportImageUrl.value) return;
  demoExportBusy.value = true;
  try {
    const blob = await renderReportBlob(buildDemoExportPayload());
    demoExportImageUrl.value = URL.createObjectURL(blob);
  } catch {
    demoExportError.value = "示例生成失败，请稍后重试";
  } finally {
    demoExportBusy.value = false;
  }
}

function closeDemoExportDialog() {
  demoExportDialogOpen.value = false;
}

const steps = [
  {
    title: "注册账号",
    body: "在网页完成注册，保存属于你的 API Key。"
  },
  {
    title: "安装客户端",
    body: "在每台电脑安装客户端，登录账号即可自动获取 API Key 并开始采集；也可手动填入同一把 API Key。"
  },
  {
    title: "打开仪表盘",
    body: "网页查看合计数据，或按设备筛选热力图与趋势。"
  }
];

const GITHUB_URL = "https://github.com/terenzzzz/Tappy";

const platforms = [
  {
    id: "macos",
    name: "macOS",
    status: "on",
    label: "已支持",
    // Download URLs come from the backend (GET /api/v1/releases); read lazily so they update when loaded.
    get href() {
      return releases.macos.url;
    },
    get version() {
      return releases.macos.version;
    },
    action: "下载 .dmg"
  },
  {
    id: "windows",
    name: "Windows",
    status: "on",
    label: "已支持",
    get href() {
      return releases.windows.url;
    },
    get version() {
      return releases.windows.version;
    },
    action: "下载 .exe"
  },
  { id: "linux", name: "Linux", status: "soon", label: "即将推出", href: "", action: "敬请期待" }
];


const loggedIn = computed(() => isLoggedIn());
const primaryHref = computed(() => (loggedIn.value ? "/dashboard" : "/login"));
const primaryLabel = computed(() => (loggedIn.value ? "进入仪表盘" : "立即体验"));
const navScrolled = ref(false);
const menuOpen = ref(false);

// Banner (panel + mouse card) keeps its desktop layout on narrow screens and is zoomed out instead.
const BANNER_DESIGN_WIDTH = 624;
function calcBannerZoom() {
  if (typeof window === "undefined" || window.innerWidth > 980) return 1;
  const available = window.innerWidth - 56; // hero side padding (28px x 2)
  return Math.min(1, Math.max(0.3, available / BANNER_DESIGN_WIDTH));
}
const bannerZoom = ref(calcBannerZoom());
function updateBannerZoom() {
  bannerZoom.value = calcBannerZoom();
}
const healthTone = ref("unknown");
const landingRoot = ref(null);
let healthPollId = 0;
let revealNodes = [];
let revealRaf = 0;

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

async function refreshHealthTone() {
  try {
    const probe = await probeSystemStatus();
    healthTone.value = probe.tone || "down";
  } catch {
    healthTone.value = "down";
  }
}

function updateNavScrolled() {
  navScrolled.value = window.scrollY > 12;
}

function easeOutCubic(t) {
  return 1 - (1 - t) ** 3;
}

function updateRevealProgress() {
  revealRaf = 0;
  if (!revealNodes.length) return;
  const vh = window.innerHeight || 1;
  // Begin as the block approaches the viewport; finish near mid screen.
  const start = vh * 1.02;
  const end = vh * 0.48;
  const span = Math.max(1, start - end);

  for (const node of revealNodes) {
    const rect = node.getBoundingClientRect();
    const focusY = rect.top + Math.min(56, rect.height * 0.18);
    const raw = (start - focusY) / span;
    const progress = easeOutCubic(Math.min(1, Math.max(0, raw)));
    node.style.setProperty("--reveal-p", progress.toFixed(4));
    node.classList.toggle("is-revealed", progress > 0.92);
  }
}

function scheduleRevealProgress() {
  if (revealRaf) return;
  revealRaf = window.requestAnimationFrame(updateRevealProgress);
}

const reduceMotion =
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** (Re)collect reveal targets — needed again whenever the feature tab swaps its blocks. */
function bindReveal() {
  if (!landingRoot.value) return;
  revealNodes = [...landingRoot.value.querySelectorAll("[data-reveal]")];
  if (reduceMotion) {
    revealNodes.forEach((node) => {
      node.style.setProperty("--reveal-p", "1");
      node.classList.add("is-revealed");
    });
  } else {
    updateRevealProgress();
  }
}

watch(activeTab, () => {
  void nextTick(bindReveal);
});

/** Scroll so the section sits just below the fixed top bar (ignores the dropdown menu's height). */
function scrollToTarget(target) {
  const bar = document.querySelector(".landing-nav");
  const offset = (bar?.getBoundingClientRect().height || 72) + 16;
  const top = window.scrollY + target.getBoundingClientRect().top - offset;
  window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
}

async function scrollToSection(event, id) {
  event.preventDefault();
  const wanted = features.find((item) => item.id === id);
  if (wanted && wanted.group !== activeTab.value) {
    activeTab.value = wanted.group;
    await nextTick();
  }
  const target = document.getElementById(id);
  if (!target) return;
  scrollToTarget(target);
  history.replaceState(null, "", `#${id}`);
}

async function onMenuAnchor(event, id) {
  menuOpen.value = false;
  await scrollToSection(event, id);
}

function closeMenu() {
  menuOpen.value = false;
}

function onMenuKeydown(event) {
  if (event.key !== "Escape") return;
  if (demoExportDialogOpen.value) {
    closeDemoExportDialog();
    return;
  }
  menuOpen.value = false;
}

function onMenuResize() {
  if (window.innerWidth > 900) menuOpen.value = false;
}

onMounted(() => {
  window.addEventListener("click", closeMenu);
  window.addEventListener("keydown", onMenuKeydown);
  window.addEventListener("resize", onMenuResize);
  void loadReleases();
  updateNavScrolled();
  window.addEventListener("scroll", updateNavScrolled, { passive: true });
  window.addEventListener("resize", updateBannerZoom);
  void refreshHealthTone();
  healthPollId = window.setInterval(() => {
    void refreshHealthTone();
  }, 30000);

  if (landingRoot.value) {
    bindReveal();
    if (!reduceMotion) {
      window.addEventListener("scroll", scheduleRevealProgress, { passive: true });
      window.addEventListener("resize", scheduleRevealProgress);
    }
  }

  const hash = window.location.hash.replace(/^#/, "");
  if (!hash) return;
  requestAnimationFrame(() => {
    const target = document.getElementById(hash);
    if (!target) return;
    scrollToTarget(target);
  });
});

onUnmounted(() => {
  window.removeEventListener("click", closeMenu);
  window.removeEventListener("keydown", onMenuKeydown);
  window.removeEventListener("resize", onMenuResize);
  window.removeEventListener("scroll", updateNavScrolled);
  window.removeEventListener("resize", updateBannerZoom);
  window.removeEventListener("scroll", scheduleRevealProgress);
  window.removeEventListener("resize", scheduleRevealProgress);
  window.clearInterval(healthPollId);
  if (revealRaf) window.cancelAnimationFrame(revealRaf);
  revealRaf = 0;
  revealNodes = [];
  if (demoExportImageUrl.value) {
    URL.revokeObjectURL(demoExportImageUrl.value);
    demoExportImageUrl.value = "";
  }
});
</script>

<template>
  <div ref="landingRoot" class="landing">
    <header class="landing-nav-shell" :class="{ 'is-scrolled': navScrolled, 'is-menu-open': menuOpen }">
      <div class="landing-nav">
        <a class="brand-row brand-link" href="/">
          <img class="brand-logo" src="/logo.png" width="28" height="28" alt="Tappy" />
          <span class="brand">Tappy</span>
        </a>
        <nav class="landing-nav-links" aria-label="页面导航">
          <a class="landing-nav-desktop" href="#how" @click="scrollToSection($event, 'how')">使用方式</a>
          <a class="landing-nav-desktop" href="#install" @click="scrollToSection($event, 'install')">安装</a>
          <a class="landing-nav-desktop" href="#features" @click="scrollToSection($event, 'features')">功能</a>
          <a class="landing-nav-desktop" href="/leaderboard">排行榜</a>
          <a
            class="ghost-btn landing-github-btn landing-nav-desktop"
            :href="GITHUB_URL"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Tappy on GitHub"
            title="在 GitHub 查看源码"
          >
            <GithubIcon :size="16" />
            <span class="landing-github-text">GitHub</span>
          </a>
          <a
            class="ghost-btn status-nav-btn landing-nav-desktop"
            :data-tone="healthTone"
            href="/status"
            :title="healthLabel"
            :aria-label="`系统状态：${healthLabel}`"
          >
            <span class="status-nav-dot" aria-hidden="true" />
            <span class="status-nav-text">状态</span>
          </a>
          <ThemeToggle />
          <a class="ghost-btn" :href="primaryHref">{{ loggedIn ? "仪表盘" : "登录" }}</a>
          <button
            type="button"
            class="ghost-btn landing-menu-btn"
            :class="{ 'is-open': menuOpen }"
            :aria-expanded="menuOpen"
            aria-controls="landing-menu"
            :aria-label="menuOpen ? '关闭菜单' : '打开菜单'"
            @click.stop="menuOpen = !menuOpen"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              aria-hidden="true"
            >
              <template v-if="menuOpen">
                <path d="M6 6l12 12M18 6L6 18" />
              </template>
              <template v-else>
                <path d="M4 7h16M4 12h16M4 17h16" />
              </template>
            </svg>
          </button>
        </nav>
      </div>
      <Transition name="landing-menu">
        <div v-if="menuOpen" id="landing-menu" class="landing-menu" @click.stop>
          <a href="#how" @click="onMenuAnchor($event, 'how')">使用方式</a>
          <a href="#install" @click="onMenuAnchor($event, 'install')">安装</a>
          <a href="#features" @click="onMenuAnchor($event, 'features')">功能</a>
          <a href="/leaderboard" @click="menuOpen = false">排行榜</a>
          <a :href="GITHUB_URL" target="_blank" rel="noopener noreferrer" @click="menuOpen = false">
            <GithubIcon :size="16" />
            GitHub
          </a>
          <a href="/status" class="landing-menu-status" :data-tone="healthTone" @click="menuOpen = false">
            <span class="status-nav-dot" aria-hidden="true" />
            系统状态 · {{ healthLabel }}
          </a>
        </div>
      </Transition>
    </header>

    <main>
    <section class="landing-hero">
      <div class="landing-banner-glow" aria-hidden="true" />
      <div class="landing-hero-inner">
        <div class="landing-hero-copy">
          <h1 class="landing-hero-title landing-rise" style="--rise-delay: 0ms">
            <span class="landing-brand-mark">Tappy</span>
            <span class="landing-headline">键盘与鼠标习惯分析</span>
          </h1>
          <p class="landing-sub landing-rise" style="--rise-delay: 160ms">
            多设备静默采集键盘与鼠标，<br />网页统一查看热力图、常用键与趋势。
          </p>
          <div class="landing-cta landing-rise" style="--rise-delay: 240ms">
            <a class="landing-btn-primary" :href="primaryHref">{{ primaryLabel }}</a>
            <a
              class="landing-btn-secondary"
              href="#install"
              @click="scrollToSection($event, 'install')"
            >
              下载客户端
            </a>
            <a
              class="landing-btn-secondary landing-btn-github"
              :href="GITHUB_URL"
              target="_blank"
              rel="noopener noreferrer"
            >
              <GithubIcon :size="16" />
              GitHub
            </a>
          </div>
        </div>

        <div
          class="landing-hero-visual landing-rise"
          :style="{ '--rise-delay': '180ms', '--banner-zoom': bannerZoom }"
        >
          <div class="landing-banner-stage landing-banner-float">
          <div class="landing-banner-panel landing-banner-dash" aria-hidden="true">
            <div class="landing-banner-meta">
              <div>
                <span class="landing-banner-label">{{ demoActiveDeviceMeta.name }} · 今日按键</span>
                <strong class="landing-banner-value">
                  <AnimatedNumber :value="demoActiveDeviceMeta.total" />
                </strong>
              </div>
              <span class="landing-banner-chip">多设备预览</span>
            </div>

            <div class="landing-device-switch" role="presentation">
              <button
                v-for="device in demoDevices"
                :key="device.id"
                type="button"
                class="landing-device-chip"
                :aria-pressed="demoActiveDevice === device.id"
                tabindex="-1"
                @click="demoActiveDevice = device.id"
              >
                {{ device.name }}
              </button>
            </div>

            <div class="landing-dash-metrics">
              <div class="landing-dash-metric">
                <span>最高频键</span>
                <strong>{{ demoActiveDeviceMeta.topKey }}</strong>
              </div>
              <div class="landing-dash-metric">
                <span>接入设备</span>
                <strong>{{ demoDeviceBreakdown.length }}</strong>
              </div>
              <div class="landing-dash-metric">
                <span>近 7 日峰值</span>
                <strong><AnimatedNumber :value="demoTrendPeak" /></strong>
              </div>
            </div>

            <div class="landing-dash-trend">
              <div class="landing-dash-trend-head">
                <span>每日趋势</span>
                <strong><AnimatedNumber :value="demoTrendSum" /></strong>
              </div>
              <svg
                class="landing-dash-spark"
                :viewBox="`0 0 ${demoSpark.width} ${demoSpark.height}`"
                role="img"
              >
                <defs>
                  <linearGradient id="landingSparkFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.22" />
                    <stop offset="100%" stop-color="var(--accent)" stop-opacity="0" />
                  </linearGradient>
                </defs>
                <path class="landing-spark-area" :d="demoSpark.area" fill="url(#landingSparkFill)" />
                <path
                  class="landing-spark-line"
                  :d="demoSpark.line"
                  fill="none"
                  stroke="var(--accent)"
                  stroke-width="3"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </div>

            <ul class="landing-dash-keys">
              <li
                v-for="(item, index) in demoTopKeys.slice(0, 5)"
                :key="item.keyCode"
                :style="{ '--bar-delay': `${420 + index * 70}ms` }"
              >
                <span class="landing-dash-rank">{{ index + 1 }}</span>
                <span class="landing-dash-key">{{ item.keyName }}</span>
                <span class="landing-dash-bar" :style="{ '--p': `${(item.count / demoTopKeys[0].count) * 0.6}` }" />
                <span class="landing-dash-count"><AnimatedNumber :value="item.count" /></span>
              </li>
            </ul>
          </div>

          <div class="landing-banner-mouse" aria-hidden="true">
            <div class="landing-banner-mouse-head">
              <span class="landing-banner-mouse-label">鼠标 · 今日点击</span>
              <span class="landing-banner-mouse-delta">↑ {{ demoMouseDelta }}%</span>
            </div>
            <strong class="landing-banner-mouse-value">
              <AnimatedNumber :value="demoActiveMouse.clicks.total" />
            </strong>
            <MouseFigure :parts="demoActiveMouseParts" decorative />
            <ul class="landing-banner-mouse-rows">
              <li>
                <span>滚轮</span>
                <strong>{{ formatNumber(demoActiveMouse.scroll.total) }} 格</strong>
              </li>
              <li>
                <span>移动距离</span>
                <strong>约 {{ demoMouseMeters }} 米</strong>
              </li>
              <li>
                <span>侧键</span>
                <strong>{{ formatNumber(demoMouseSideClicks) }} 次</strong>
              </li>
              <li>
                <span>双击</span>
                <strong>{{ formatNumber(demoActiveMouse.clicks.double || 0) }} 次</strong>
              </li>
            </ul>
          </div>
          </div>
        </div>
      </div>
    </section>

    <section id="how" class="landing-section landing-how">
      <div class="landing-section-head" data-reveal>
        <h2>三步开始</h2>
      </div>
      <ol class="landing-steps">
        <li
          v-for="(item, index) in steps"
          :key="item.title"
          data-reveal
          :style="{ '--reveal-delay': `${80 + index * 90}ms` }"
        >
          <div class="landing-step-top">
            <span class="landing-step-num" aria-hidden="true">
              {{ String(index + 1).padStart(2, "0") }}
            </span>
            <span v-if="index < steps.length - 1" class="landing-step-line" aria-hidden="true" />
          </div>
          <h3>{{ item.title }}</h3>
          <p>{{ item.body }}</p>
        </li>
      </ol>
      <div class="landing-how-cta" data-reveal style="--reveal-delay: 280ms">
        <a class="landing-btn-secondary" href="/guide">查看详细教程</a>
      </div>
    </section>

    <section id="install" class="landing-section landing-platforms">
      <div class="landing-section-head" data-reveal>
        <h2>平台支持</h2>
        <p>同一账号可在多台设备同步；选择你的系统，一键下载对应安装包。</p>
      </div>
      <ul class="landing-platform-row">
        <li
          v-for="(item, index) in platforms"
          :key="item.id"
          data-reveal
          :style="{ '--reveal-delay': `${60 + index * 80}ms` }"
          :data-state="item.status"
        >
          <span class="landing-platform-icon" aria-hidden="true">
            <PlatformIcon :platform="item.id" :size="26" />
          </span>
          <span class="landing-platform-copy">
            <strong>{{ item.name }}</strong>
            <span class="landing-platform-status">
              <i aria-hidden="true" />{{ item.label }}
              <em v-if="item.version" class="landing-platform-version">v{{ item.version }}</em>
            </span>
          </span>
          <a
            v-if="item.href"
            class="landing-platform-dl"
            :href="item.href"
            :aria-label="`下载 ${item.name} 客户端`"
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 3v12m0 0l-4.5-4.5M12 15l4.5-4.5M4 20h16" />
            </svg>
            {{ item.action }}
          </a>
          <span v-else class="landing-platform-dl is-disabled" aria-disabled="true">
            {{ item.action }}
          </span>
        </li>
      </ul>
    </section>

    <section id="features" class="landing-section">
      <div class="landing-section-head" data-reveal>
        <h2>功能一览</h2>
        <p>键盘热力图、鼠标统计、多设备同步、导出报告与排行榜，都在同一块仪表盘里。</p>
      </div>
      <div class="landing-feature-tabs" data-reveal>
        <div class="segmented" role="group" aria-label="功能分类">
          <button
            v-for="tab in featureTabs"
            :key="tab.id"
            type="button"
            :aria-pressed="activeTab === tab.id"
            @click="activeTab = tab.id"
          >
            {{ tab.label }}
          </button>
        </div>
      </div>
      <div class="landing-feature-blocks">
        <article
          v-for="item in features"
          v-show="item.group === activeTab"
          :id="item.id"
          :key="item.id"
          class="landing-feature-block"
          :class="{ 'is-lead': featureIndexInGroup(item) === 0 }"
          data-reveal
          :style="{ '--reveal-delay': `${featureIndexInGroup(item) * 60}ms` }"
          :data-flip="featureIndexInGroup(item) % 2 === 1 ? 'yes' : 'no'"
        >
          <div class="landing-feature-copy">
            <span class="landing-feature-index">{{ String(featureIndexInGroup(item) + 1).padStart(2, "0") }}</span>
            <h3>{{ item.title }}</h3>
            <p>{{ item.body }}</p>
          </div>

          <div
            class="landing-feature-preview"
            :class="{ 'is-interactive': INTERACTIVE_FEATURES.includes(item.id) }"
            :aria-hidden="INTERACTIVE_FEATURES.includes(item.id) ? undefined : 'true'"
          >
            <div v-if="item.id === 'devices'" class="landing-devices-preview">
              <div class="landing-device-switch" role="group" aria-label="预览设备筛选">
                <button
                  v-for="device in demoDevices"
                  :key="`feature-${device.id}`"
                  type="button"
                  class="landing-device-chip"
                  :aria-pressed="demoActiveDevice === device.id"
                  @click="demoActiveDevice = device.id"
                >
                  {{ device.name }}
                </button>
              </div>
              <div class="landing-devices-summary">
                <span>今日按键</span>
                <strong><AnimatedNumber :value="demoActiveDeviceMeta.total" /></strong>
              </div>
              <ul class="landing-devices-list">
                <li
                  v-for="device in demoDeviceBreakdown"
                  :key="`row-${device.id}`"
                  :data-active="demoActiveDevice === device.id || demoActiveDevice === 'all' ? 'yes' : 'no'"
                >
                  <div class="landing-devices-row-copy">
                    <strong>{{ device.name }}</strong>
                    <span class="device-platform">
                      <PlatformIcon :platform="device.platform" />
                      {{ device.platform }}
                    </span>
                  </div>
                  <span
                    class="landing-devices-bar"
                    :style="{ '--p': String(device.share) }"
                    aria-hidden="true"
                  />
                  <span class="landing-devices-count">
                    <AnimatedNumber :value="device.total" />
                  </span>
                </li>
              </ul>
            </div>
            <div v-else-if="item.id === 'filter'" class="landing-filter-preview">
              <div class="landing-filter-bar">
                <div class="date-nav" role="group" aria-label="预览日期切换">
                  <button
                    type="button"
                    class="date-nav-btn"
                    aria-label="前一天"
                    :disabled="demoFilterIndex === 0"
                    @click="shiftDemoFilterDay(-1)"
                  >
                    <span class="date-nav-chevron" aria-hidden="true">‹</span>
                  </button>
                  <span class="date-pill landing-filter-pill">
                    <span class="date-pill-text">{{ demoFilterDayLabel }}</span>
                  </span>
                  <button
                    type="button"
                    class="date-nav-btn"
                    aria-label="后一天"
                    :disabled="demoFilterIndex === demoTrendPoints.length - 1"
                    @click="shiftDemoFilterDay(1)"
                  >
                    <span class="date-nav-chevron" aria-hidden="true">›</span>
                  </button>
                </div>
                <div class="device-seg" role="radiogroup" aria-label="预览设备过滤">
                  <button
                    v-for="device in demoDevices"
                    :key="`filter-${device.id}`"
                    type="button"
                    class="device-seg-item"
                    role="radio"
                    :aria-checked="demoFilterDevice === device.id"
                    @click="demoFilterDevice = device.id"
                  >
                    <PlatformIcon v-if="device.id !== 'all'" :platform="device.platform" :size="14" />
                    <span>{{ device.name }}</span>
                  </button>
                </div>
              </div>
              <div class="landing-devices-summary">
                <span>{{ demoFilterDeviceMeta.name }} · 按键次数</span>
                <strong><AnimatedNumber :value="demoFilterActive.total" /></strong>
              </div>
              <div class="landing-filter-line" role="group" aria-label="近 7 日按键量">
                <svg
                  class="landing-filter-line-svg"
                  :viewBox="`0 0 ${demoFilterChart.width} ${demoFilterChart.height}`"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="landingFilterFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.22" />
                      <stop offset="100%" stop-color="var(--accent)" stop-opacity="0" />
                    </linearGradient>
                  </defs>
                  <line
                    v-for="y in demoFilterChart.grid"
                    :key="y"
                    x1="0"
                    :x2="demoFilterChart.width"
                    :y1="y"
                    :y2="y"
                    stroke="var(--divider)"
                    stroke-width="1"
                  />
                  <line
                    :x1="demoFilterChart.active.x"
                    :x2="demoFilterChart.active.x"
                    :y1="demoFilterChart.active.y"
                    :y2="demoFilterChart.height - 12"
                    stroke="var(--accent)"
                    stroke-opacity="0.35"
                    stroke-width="1.5"
                    stroke-dasharray="3 4"
                  />
                  <path :d="demoFilterChart.area" fill="url(#landingFilterFill)" />
                  <path
                    :d="demoFilterChart.line"
                    fill="none"
                    stroke="var(--accent)"
                    stroke-width="3"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                  <circle
                    v-for="(c, index) in demoFilterChart.coords"
                    :key="index"
                    :cx="c.x"
                    :cy="c.y"
                    :r="c.active ? 6 : 4"
                    fill="var(--surface)"
                    stroke="var(--accent)"
                    stroke-width="2.5"
                  />
                  <text
                    :x="demoFilterChart.active.x"
                    :y="demoFilterChart.active.y - 14"
                    text-anchor="middle"
                    fill="var(--text)"
                    font-size="15"
                    font-weight="600"
                    font-family="var(--font)"
                  >
                    {{ demoFilterChart.active.total.toLocaleString("zh-CN") }}
                  </text>
                </svg>
                <div class="landing-filter-line-labels" aria-hidden="true">
                  <span
                    v-for="(bar, index) in demoFilterBars"
                    :key="bar.day"
                    :data-active="demoFilterChart.coords[index].active ? 'yes' : 'no'"
                  >周{{ bar.weekday }}</span>
                </div>
                <div class="landing-filter-line-hits" @mouseleave="demoFilterHover = -1">
                  <button
                    v-for="(bar, index) in demoFilterBars"
                    :key="bar.day"
                    type="button"
                    :aria-label="`${bar.day}：${bar.total.toLocaleString('zh-CN')} 次`"
                    :aria-pressed="bar.active"
                    @click="demoFilterIndex = index"
                    @mouseenter="demoFilterHover = index"
                    @focus="demoFilterHover = index"
                    @blur="demoFilterHover = -1"
                  />
                </div>
              </div>
            </div>
            <div v-else-if="item.id === 'export'" class="landing-export-preview">
              <div class="landing-export-panel">
                <div class="landing-export-head">
                  <strong>导出报告</strong>
                  <span>选择范围后生成带 Tappy 水印的图片</span>
                </div>
                <div class="landing-export-field">
                  <span class="export-field-label">日期范围</span>
                  <div class="segmented export-segmented" role="group" aria-label="预览导出日期范围">
                    <button
                      v-for="preset in demoExportRanges"
                      :key="preset.id"
                      type="button"
                      :aria-pressed="demoExportRange === preset.id"
                      @click="demoExportRange = preset.id"
                    >
                      {{ preset.label }}
                    </button>
                  </div>
                </div>
                <div class="landing-export-field">
                  <span class="export-field-label">内容</span>
                  <div class="segmented export-segmented" role="group" aria-label="预览报告内容">
                    <button
                      v-for="opt in demoExportContents"
                      :key="opt.id"
                      type="button"
                      :aria-pressed="demoExportContent === opt.id"
                      @click="demoExportContent = opt.id"
                    >
                      {{ opt.label }}
                    </button>
                  </div>
                </div>
                <p class="export-hint" data-tone="ok">{{ demoExportPreview.hint }}</p>
                <p class="landing-export-tip">点击右侧卡片查看近 7 天综合报告示例</p>
              </div>
              <button
                type="button"
                class="landing-export-card"
                aria-label="查看综合报告示例"
                @click="openDemoExportDialog"
              >
                <div class="landing-export-card-top">
                  <span class="landing-export-brand">Tappy</span>
                  <span class="landing-export-header">
                    <strong class="landing-export-user">{{ demoExportUsername }}</strong>
                    <span class="landing-export-badge">{{ demoExportPreview.subtitle }}</span>
                  </span>
                </div>
                <div class="landing-export-card-meta">
                  <span>{{ demoExportPreview.dayLabel }}</span>
                </div>
                <div class="landing-export-card-stats">
                  <div v-if="demoExportPreview.showKeys" class="landing-export-stat">
                    <span>按键次数</span>
                    <strong><AnimatedNumber :value="demoExportPreview.keys" /></strong>
                  </div>
                  <div v-if="demoExportPreview.showMouse" class="landing-export-stat">
                    <span>鼠标点击</span>
                    <strong><AnimatedNumber :value="demoExportPreview.clicks" /></strong>
                  </div>
                </div>
                <div class="landing-export-watermark" aria-hidden="true">Tappy</div>
              </button>
            </div>
            <div v-else-if="item.id === 'heatmap'" class="landing-preview-board">
              <div class="landing-preview-toolbar">
                <div class="segmented" role="group" aria-label="键盘布局">
                  <button
                    type="button"
                    :aria-pressed="demoKeyboardPlatform === 'macos'"
                    @click="demoKeyboardPlatform = 'macos'"
                  >
                    macOS
                  </button>
                  <button
                    type="button"
                    :aria-pressed="demoKeyboardPlatform !== 'macos'"
                    @click="demoKeyboardPlatform = 'windows'"
                  >
                    Windows
                  </button>
                </div>
              </div>
              <KeyboardHeatmap :counts="demoCounts" :platform="demoKeyboardPlatform" />
            </div>
            <div v-else-if="item.id === 'leaderboard'" class="panel landing-lb-preview">
              <div class="landing-lb-head">
                <span>{{ demoLbMetric === "mouse" ? "鼠标点击排行榜" : "按键排行榜" }}</span>
                <div class="landing-lb-controls">
                  <div class="segmented" role="group" aria-label="预览排行榜类型">
                    <button
                      type="button"
                      :aria-pressed="demoLbMetric === 'keyboard'"
                      @click="demoLbMetric = 'keyboard'"
                    >
                      键盘
                    </button>
                    <button
                      type="button"
                      :aria-pressed="demoLbMetric === 'mouse'"
                      @click="demoLbMetric = 'mouse'"
                    >
                      鼠标
                    </button>
                  </div>
                  <div class="segmented" role="group" aria-label="预览排行榜时间范围">
                    <button
                      type="button"
                      :aria-pressed="demoLbPeriod === 'day'"
                      @click="demoLbPeriod = 'day'"
                    >
                      今天
                    </button>
                    <button
                      type="button"
                      :aria-pressed="demoLbPeriod === 'week'"
                      @click="demoLbPeriod = 'week'"
                    >
                      7 天
                    </button>
                  </div>
                </div>
              </div>
              <ol class="leaderboard-list">
                <li
                  v-for="row in demoLbRows"
                  :key="`${demoLbMetric}-${demoLbPeriod}-${row.name}`"
                  :class="{ 'is-me': row.isMe, [`is-top-${row.rank}`]: row.rank <= 3 }"
                >
                  <span class="leaderboard-rank">{{ row.rank }}</span>
                  <span class="leaderboard-name">
                    <span class="leaderboard-name-text" :class="{ 'is-anon': row.anonymous }">
                      {{ row.name }}
                    </span>
                    <em v-if="row.isMe" class="leaderboard-me-tag">我</em>
                  </span>
                  <span class="leaderboard-bar" aria-hidden="true">
                    <i :style="{ '--p': String(row.share) }" />
                  </span>
                  <span class="leaderboard-count"><AnimatedNumber :value="row.total" /></span>
                </li>
              </ol>
              <a class="landing-lb-link" href="/leaderboard">查看排行榜 →</a>
            </div>
            <MouseHeatmap v-else-if="item.id === 'mouse-heatmap'" :data="demoMouse" />
            <MouseStats
              v-else-if="item.id === 'mouse-stats'"
              :data="demoMouse"
              :history="demoMouseTrendPoints"
              :day="demoTrendTo"
            />
            <TrendChart
              v-else-if="item.id === 'mouse-trend'"
              :points="demoMouseTrendPoints"
              :range-days="7"
              :to="demoTrendTo"
              aria-label="鼠标点击趋势"
            />
            <TopList v-else-if="item.id === 'toplist'" :items="demoTopKeys" />
            <ComboList v-else-if="item.id === 'combos'" :items="demoCombos" />
            <TrendChart
              v-else-if="item.id === 'trend'"
              :points="demoTrendPoints"
              :range-days="7"
              :to="demoTrendTo"
            />
          </div>
        </article>
      </div>
    </section>
    </main>

    <SiteFooter />

    <div
      v-if="demoExportDialogOpen"
      class="settings-backdrop landing-export-dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="landing-export-dialog-title"
      @click.self="closeDemoExportDialog"
    >
      <div class="settings-panel landing-export-dialog">
        <div class="settings-header">
          <div>
            <h2 id="landing-export-dialog-title">综合报告示例</h2>
            <p class="settings-subtitle">近 7 天 · 全部设备 · 键盘 + 鼠标</p>
          </div>
          <button
            type="button"
            class="settings-close"
            aria-label="关闭"
            @click="closeDemoExportDialog"
          >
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
        <div class="landing-export-dialog-body">
          <p v-if="demoExportBusy" class="landing-export-dialog-status">正在生成示例…</p>
          <p v-else-if="demoExportError" class="landing-export-dialog-status is-error">
            {{ demoExportError }}
          </p>
          <img
            v-else-if="demoExportImageUrl"
            class="landing-export-dialog-image"
            :src="demoExportImageUrl"
            alt="近 7 天全部设备键盘与鼠标综合报告示例"
          />
        </div>
      </div>
    </div>
  </div>
</template>
