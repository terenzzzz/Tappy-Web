<script setup>
import { computed } from "vue";
import { formatNumber, offsetDay } from "../api.js";
import AnimatedNumber from "./AnimatedNumber.vue";

const props = defineProps({
  /** Response of GET /mouse (null while unavailable). */
  data: { type: Object, default: null },
  /** [{ day, total }] click totals per day (same device filter as `data`). */
  history: { type: Array, default: () => [] },
  /** The day `data` belongs to (YYYY-MM-DD). */
  day: { type: String, default: "" }
});

// CSS-pixel based estimate (96 dpi); real distance depends on the screen's density.
const METERS_PER_PX = 0.0254 / 96;

const clicks = computed(() => props.data?.clicks ?? {});
const scroll = computed(() => props.data?.scroll ?? {});
const clickTotal = computed(() => Number(clicks.value.total) || 0);
const distancePx = computed(() => Number(props.data?.distancePx) || 0);
const meters = computed(() => distancePx.value * METERS_PER_PX);

const isEmpty = computed(
  () => clickTotal.value <= 0 && !(scroll.value.total > 0) && distancePx.value <= 0
);

/** Integer metres animate; kilometres / sub-10 m values need decimals so they stay plain text. */
function formatLength(m) {
  if (m >= 1000) return { text: (m / 1000).toFixed(2), unit: "公里" };
  if (m >= 10) return { number: Math.round(m), unit: "米" };
  return { text: m.toFixed(1), unit: "米" };
}

const distance = computed(() => formatLength(meters.value));

const distanceFun = computed(() => {
  const m = meters.value;
  if (m <= 0) return "还没挪动过";
  if (m < 2) return "才刚刚开始挪动";
  if (m < 100) return `约 ${(m / 28).toFixed(1)} 个篮球场的长度`;
  if (m < 4000) return `约 ${(m / 400).toFixed(2)} 圈标准操场`;
  return `约 ${(m / 400).toFixed(1)} 圈标准操场`;
});

/** Today's clicks vs the previous day. */
const dayDelta = computed(() => {
  if (!props.day) return null;
  const prev = offsetDay(props.day, -1);
  const prevTotal = Number(props.history.find((p) => p.day === prev)?.total) || 0;
  const cur = clickTotal.value;
  if (prevTotal <= 0) return { prevTotal, kind: "none" };
  const pct = Math.round(((cur - prevTotal) / prevTotal) * 100);
  return { prevTotal, pct, kind: pct > 0 ? "up" : pct < 0 ? "down" : "flat" };
});

const deltaText = computed(() => {
  const d = dayDelta.value;
  if (!d || d.kind === "none") return "—";
  if (d.kind === "flat") return "持平";
  return `${d.kind === "up" ? "↑" : "↓"} ${Math.abs(d.pct)}%`;
});

const deltaHint = computed(() => {
  const d = dayDelta.value;
  if (!d || d.kind === "none") return "前一天没有记录";
  return `前一天 ${formatNumber(d.prevTotal)} 次点击`;
});

// One wheel notch ≈ 100 CSS px of page scroll (Chrome's default); a 1080p screen is ~1080 px tall.
const SCROLL_PX_PER_NOTCH = 100;
const SCREEN_HEIGHT_PX = 1080;

const scrollPx = computed(() => (Number(scroll.value.total) || 0) * SCROLL_PX_PER_NOTCH);
const scrolled = computed(() => formatLength(scrollPx.value * METERS_PER_PX));
const scrolledHint = computed(() => {
  if (scrollPx.value <= 0) return "还没滚动过";
  const screens = scrollPx.value / SCREEN_HEIGHT_PX;
  return `约 ${screens >= 100 ? Math.round(screens) : screens.toFixed(1)} 屏网页的高度`;
});
</script>

<template>
  <div class="panel mouse-stats">
    <p v-if="isEmpty" class="chart-empty">
      还没有鼠标记录。更新客户端并开启鼠标统计后会自动同步。
    </p>
    <div v-else class="mouse-tiles">
      <div class="mouse-tile">
        <span class="mouse-tile-label">移动距离</span>
        <p class="mouse-tile-value">
          <AnimatedNumber v-if="distance.number != null" :value="distance.number" />
          <template v-else>{{ distance.text }}</template>
          <span class="mouse-tile-unit">{{ distance.unit }}</span>
        </p>
        <span class="mouse-tile-sub">{{ distanceFun }}</span>
      </div>
      <div class="mouse-tile">
        <span class="mouse-tile-label">较前一天</span>
        <p class="mouse-tile-value" :class="dayDelta ? `is-${dayDelta.kind}` : ''">
          {{ deltaText }}
        </p>
        <span class="mouse-tile-sub">{{ deltaHint }}</span>
      </div>
      <div class="mouse-tile">
        <span class="mouse-tile-label">滚过多长</span>
        <p class="mouse-tile-value">
          <AnimatedNumber v-if="scrolled.number != null" :value="scrolled.number" />
          <template v-else>{{ scrolled.text }}</template>
          <span class="mouse-tile-unit">{{ scrolled.unit }}</span>
        </p>
        <span class="mouse-tile-sub">{{ scrolledHint }}</span>
      </div>
    </div>
  </div>
</template>
