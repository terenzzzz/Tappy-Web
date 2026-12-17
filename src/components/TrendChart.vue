<script setup>
import { computed, ref } from "vue";
import { formatNumber, offsetDay, todayISO } from "../api.js";
import AnimatedNumber from "./AnimatedNumber.vue";

const props = defineProps({
  points: { type: Array, default: () => [] },
  rangeDays: { type: Number, default: 7 },
  to: { type: String, default: () => todayISO() },
  ariaLabel: { type: String, default: "按键趋势" }
});

function fillSeries(points, rangeDays, to) {
  const map = new Map(points.map((p) => [p.day, p.total]));
  const series = [];
  for (let i = rangeDays - 1; i >= 0; i -= 1) {
    const day = offsetDay(to, -i);
    series.push({ day, total: map.get(day) ?? 0 });
  }
  return series;
}

function shortDay(day) {
  return day.length >= 10 ? day.slice(5) : day;
}

const svgEl = ref(null);
const hoverIndex = ref(-1);
const tip = ref({ left: 0, top: 0 });

function fullDay(day) {
  const [y, m, d] = day.split("-").map(Number);
  const weekday = ["日", "一", "二", "三", "四", "五", "六"][new Date(y, m - 1, d).getDay()];
  return `${m}月${d}日 周${weekday}`;
}

const series = computed(() => fillSeries(props.points, props.rangeDays, props.to));
const totalSum = computed(() => series.value.reduce((sum, p) => sum + p.total, 0));

const chart = computed(() => {
  const width = 960;
  const height = 260;
  const padL = 48;
  const padR = 20;
  const padT = 20;
  const padB = 36;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const max = Math.max(...series.value.map((p) => p.total), 1);
  const step = series.value.length === 1 ? 0 : plotW / (series.value.length - 1);

  const coords = series.value.map((p, i) => {
    const x = padL + i * step;
    const y = padT + plotH - (p.total / max) * plotH;
    return { x, y, ...p };
  });

  const line = coords.map((c, i) => `${i === 0 ? "M" : "L"}${c.x},${c.y}`).join(" ");
  const area = `${line} L${coords[coords.length - 1].x},${padT + plotH} L${coords[0].x},${padT + plotH} Z`;

  const gridCount = 4;
  const gridLines = Array.from({ length: gridCount + 1 }, (_, i) => {
    const t = i / gridCount;
    const y = padT + plotH * (1 - t);
    const value = Math.round(max * t);
    return { y, value };
  });

  const labelIndexes = new Set();
  if (series.value.length <= 8) {
    series.value.forEach((_, i) => labelIndexes.add(i));
  } else {
    labelIndexes.add(0);
    labelIndexes.add(series.value.length - 1);
    const mid = Math.floor((series.value.length - 1) / 2);
    labelIndexes.add(mid);
    labelIndexes.add(Math.floor(mid / 2));
    labelIndexes.add(Math.floor((mid + series.value.length - 1) / 2));
  }

  const last = coords[coords.length - 1];
  const peak = coords.reduce((best, c) => (c.total > best.total ? c : best), coords[0]);

  const hitW = series.value.length === 1 ? plotW : step;

  return {
    width,
    height,
    padL,
    padR,
    padT,
    plotH,
    hitW,
    line,
    area,
    gridLines,
    coords,
    labelIndexes,
    last,
    peak
  };
});

const hovered = computed(() =>
  hoverIndex.value >= 0 ? chart.value.coords[hoverIndex.value] ?? null : null
);

function showHover(index) {
  const el = svgEl.value;
  const c = chart.value.coords[index];
  if (!el || !c) return;
  const box = el.getBoundingClientRect();
  const scale = Math.min(box.width / chart.value.width, box.height / chart.value.height);
  const offsetX = (box.width - chart.value.width * scale) / 2;
  const offsetY = (box.height - chart.value.height * scale) / 2;
  tip.value = { left: offsetX + c.x * scale, top: offsetY + c.y * scale };
  hoverIndex.value = index;
}

function hideHover() {
  hoverIndex.value = -1;
}
</script>

<template>
  <div class="panel chart-panel">
    <div v-if="totalSum === 0" class="chart-empty-state">
      <p class="chart-empty-title">暂无趋势数据</p>
      <p class="chart-empty">同步或开始统计后，这里会显示每日按键变化</p>
    </div>
    <template v-else>
      <div class="chart-meta">
        <span class="chart-meta-label">区间合计</span>
        <span class="chart-meta-value"><AnimatedNumber :value="totalSum" /></span>
      </div>
      <div class="chart-wrap" @mouseleave="hideHover">
      <svg
        ref="svgEl"
        class="chart"
        :viewBox="`0 0 ${chart.width} ${chart.height}`"
        role="img"
        :aria-label="ariaLabel"
      >
        <defs>
          <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.2" />
            <stop offset="100%" stop-color="var(--accent)" stop-opacity="0" />
          </linearGradient>
        </defs>

        <g v-for="g in chart.gridLines" :key="g.y">
          <line
            :x1="chart.padL"
            :y1="g.y"
            :x2="chart.width - chart.padR"
            :y2="g.y"
            stroke="var(--divider)"
            stroke-width="1"
          />
          <text
            :x="chart.padL - 10"
            :y="g.y + 4"
            text-anchor="end"
            fill="var(--text-secondary)"
            font-size="11"
            font-family="var(--font)"
          >
            {{ formatNumber(g.value) }}
          </text>
        </g>

        <path :d="chart.area" fill="url(#trendFill)" />
        <path
          :d="chart.line"
          fill="none"
          stroke="var(--accent)"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        />

        <line
          v-if="hovered"
          :x1="hovered.x"
          :x2="hovered.x"
          :y1="chart.padT"
          :y2="chart.padT + chart.plotH"
          stroke="var(--accent)"
          stroke-opacity="0.35"
          stroke-width="1.5"
          stroke-dasharray="3 4"
        />

        <circle
          v-for="c in chart.coords.filter((p) => p.total > 0 || p === hovered)"
          :key="c.day"
          :cx="c.x"
          :cy="c.y"
          :r="c === hovered ? 6 : c === chart.last || c === chart.peak ? 4.5 : 3"
          :fill="c === hovered ? 'var(--accent)' : 'var(--surface)'"
          stroke="var(--accent)"
          stroke-width="2"
        />

        <text
          v-for="i in Array.from(chart.labelIndexes)"
          :key="`x-${chart.coords[i].day}`"
          :x="chart.coords[i].x"
          :y="chart.height - 10"
          :text-anchor="
            i === 0 ? 'start' : i === chart.coords.length - 1 ? 'end' : 'middle'
          "
          fill="var(--text-secondary)"
          font-size="11"
          font-family="var(--font)"
        >
          {{ shortDay(chart.coords[i].day) }}
        </text>

        <rect
          v-for="(c, i) in chart.coords"
          :key="`hit-${c.day}`"
          class="chart-hit"
          :x="c.x - chart.hitW / 2"
          :y="chart.padT"
          :width="chart.hitW"
          :height="chart.plotH"
          fill="transparent"
          @mouseenter="showHover(i)"
          @pointerdown="showHover(i)"
        />
      </svg>
      <div
        v-if="hovered"
        class="chart-tip"
        :style="{ left: `${tip.left}px`, top: `${tip.top}px` }"
        role="status"
      >
        <span class="chart-tip-day">{{ fullDay(hovered.day) }}</span>
        <strong class="chart-tip-value">{{ formatNumber(hovered.total) }}</strong>
      </div>
      </div>
    </template>
  </div>
</template>
