<script setup>
import { computed } from "vue";
import { formatNumber } from "../api.js";

const props = defineProps({
  /** Output of buildMouseParts(): [{ key, label, count, level }] */
  parts: { type: Array, default: () => [] },
  /** Key of the part to highlight (kept in sync with a list next to the figure). */
  hovered: { type: String, default: "" },
  /** Draw "左键 / 右键" names and counts on the two big buttons. */
  labels: { type: Boolean, default: false },
  /** Purely decorative (e.g. the banner): no hover titles, hidden from assistive tech. */
  decorative: { type: Boolean, default: false }
});

const emit = defineEmits(["hover"]);

const byKey = computed(() => Object.fromEntries(props.parts.map((p) => [p.key, p])));

function level(key) {
  return byKey.value[key]?.level ?? 0;
}

function textClass(key) {
  return level(key) >= 2 ? "on-heat" : "";
}

function tip(key) {
  const p = byKey.value[key];
  return p ? `${p.label}：${formatNumber(p.count)}` : "";
}

const count = (key) => byKey.value[key]?.count ?? 0;

const RECTS = [
  { key: "up", x: 138, y: 36, w: 24, h: 30, rx: 9 },
  { key: "middle", x: 138, y: 69, w: 24, h: 30, rx: 9 },
  { key: "down", x: 138, y: 102, w: 24, h: 30, rx: 9 },
  { key: "forward", x: 48, y: 172, w: 28, h: 38, rx: 10 },
  { key: "back", x: 48, y: 214, w: 28, h: 44, rx: 10 }
];

const BUTTONS = [
  { key: "left", d: "M70,150 L70,110 C70,52 100,20 136,20 L136,150 Z" },
  { key: "right", d: "M164,20 C200,20 230,52 230,110 L230,150 L164,150 Z" }
];
</script>

<template>
  <svg
    class="mouse-heat-svg"
    viewBox="0 0 300 380"
    :role="decorative ? undefined : 'img'"
    :aria-label="decorative ? undefined : '鼠标按键热力图'"
    :aria-hidden="decorative ? 'true' : undefined"
  >
    <!-- palm / body -->
    <path
      class="mouse-palm"
      d="M70,150 L230,150 L230,270 C230,330 195,360 150,360 C105,360 70,330 70,270 Z"
    />

    <!-- left / right buttons -->
    <path
      v-for="b in BUTTONS"
      :key="b.key"
      class="mouse-part"
      :class="[`level-${level(b.key)}`, { 'is-active': hovered === b.key }]"
      :d="b.d"
      @mouseenter="emit('hover', b.key)"
      @mouseleave="emit('hover', '')"
    >
      <title v-if="!decorative">{{ tip(b.key) }}</title>
    </path>

    <!-- wheel (up / middle click / down) and side buttons -->
    <rect
      v-for="r in RECTS"
      :key="r.key"
      class="mouse-part"
      :class="[`level-${level(r.key)}`, { 'is-active': hovered === r.key }]"
      :x="r.x"
      :y="r.y"
      :width="r.w"
      :height="r.h"
      :rx="r.rx"
      @mouseenter="emit('hover', r.key)"
      @mouseleave="emit('hover', '')"
    >
      <title v-if="!decorative">{{ tip(r.key) }}</title>
    </rect>

    <!-- outline drawn last so the silhouette stays crisp -->
    <path
      class="mouse-body-outline"
      d="M70,110 C70,50 105,20 150,20 C195,20 230,50 230,110 L230,270 C230,330 195,360 150,360 C105,360 70,330 70,270 Z"
    />

    <template v-if="labels">
      <text class="mouse-part-text" :class="textClass('left')" x="103" y="82">左键</text>
      <text class="mouse-part-text is-count" :class="textClass('left')" x="103" y="106">
        {{ formatNumber(count("left")) }}
      </text>
      <text class="mouse-part-text" :class="textClass('right')" x="197" y="82">右键</text>
      <text class="mouse-part-text is-count" :class="textClass('right')" x="197" y="106">
        {{ formatNumber(count("right")) }}
      </text>
    </template>
  </svg>
</template>
