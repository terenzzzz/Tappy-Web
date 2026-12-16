<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";

/**
 * Odometer-style number: every digit is a vertical reel that rolls to its target.
 * Works for big jumps (initial load: 0 → total) and for tiny live updates (+1),
 * since only the digits that change move.
 */
const props = defineProps({
  value: { type: Number, default: 0 }
});

const formatter = new Intl.NumberFormat("zh-CN");

const reduceMotion =
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const rootRef = ref(null);
const started = ref(reduceMotion);
let observer = null;

function safe(n) {
  return Number.isFinite(n) ? Math.round(n) : 0;
}

const text = computed(() => formatter.format(safe(props.value)));

/** Characters laid out right-to-left so the ones digit keeps a stable identity. */
const cells = computed(() => {
  const chars = [...text.value];
  let digitIndex = 0;
  const out = [];
  for (let i = chars.length - 1; i >= 0; i--) {
    const ch = chars[i];
    if (/\d/.test(ch)) {
      out.push({ key: `d${digitIndex}`, digit: Number(ch), order: digitIndex });
      digitIndex++;
    } else {
      out.push({ key: `s${i}-${ch}`, sep: ch });
    }
  }
  return out.reverse();
});

// Reel positions per digit cell (0–19: the reel holds 0–9 twice so counting up can wrap 9 → 0).
const shown = ref({});
const snapping = ref(false);
let lastValue = 0;
let snapTimer = 0;

function ensureCells() {
  const next = {};
  for (const cell of cells.value) {
    if (!cell.sep) next[cell.key] = shown.value[cell.key] ?? 0;
  }
  shown.value = next;
}

function afterFrames(fn) {
  nextTick(() => requestAnimationFrame(() => requestAnimationFrame(fn)));
}

/** Jump (without animation) from the second copy of the reel back to the first. */
function normalize() {
  clearTimeout(snapTimer);
  const next = { ...shown.value };
  let changed = false;
  for (const key of Object.keys(next)) {
    if (next[key] >= 10) {
      next[key] -= 10;
      changed = true;
    }
  }
  if (changed) {
    snapping.value = true;
    shown.value = next;
  }
  return changed;
}

function applyTargets() {
  const increasing = safe(props.value) >= lastValue;
  lastValue = safe(props.value);
  const next = {};
  for (const cell of cells.value) {
    if (cell.sep) continue;
    const cur = shown.value[cell.key] ?? 0;
    // Counting up past 9 keeps rolling forward (…8, 9, 0, 1…) instead of spinning back.
    next[cell.key] = increasing && cell.digit < cur ? cell.digit + 10 : cell.digit;
  }
  snapping.value = false;
  shown.value = next;
  snapTimer = setTimeout(() => {
    const had = Object.values(shown.value).some((v) => v >= 10);
    if (had) normalize();
    afterFrames(() => (snapping.value = false));
  }, 1300);
}

function roll() {
  ensureCells();
  const jumped = normalize();
  afterFrames(() => {
    ensureCells();
    applyTargets();
  });
  if (!jumped) snapping.value = false;
}

function settle() {
  ensureCells();
  const next = {};
  for (const cell of cells.value) if (!cell.sep) next[cell.key] = cell.digit;
  shown.value = next;
  lastValue = safe(props.value);
}

onMounted(() => {
  if (reduceMotion) {
    settle();
    return;
  }
  ensureCells();
  if (typeof IntersectionObserver === "undefined" || !rootRef.value) {
    started.value = true;
    roll();
    return;
  }
  observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        observer?.disconnect();
        observer = null;
        started.value = true;
        roll();
      }
    },
    { threshold: 0.2 }
  );
  observer.observe(rootRef.value);
});

watch(text, () => {
  if (reduceMotion) {
    settle();
    return;
  }
  if (!started.value) {
    ensureCells();
    return;
  }
  roll();
});

onBeforeUnmount(() => {
  observer?.disconnect();
  clearTimeout(snapTimer);
});
</script>

<template>
  <span ref="rootRef" class="odo" :class="{ 'is-static': reduceMotion, 'is-snap': snapping }">
    <span class="visually-hidden">{{ text }}</span>
    <span class="odo-visual" aria-hidden="true">
      <template v-for="cell in cells" :key="cell.key">
        <span v-if="cell.sep" class="odo-sep">{{ cell.sep }}</span>
        <span v-else class="odo-digit">
          <span
            class="odo-reel"
            :style="{
              '--pos': shown[cell.key] ?? 0,
              '--delay': `${Math.min(cell.order, 6) * 35}ms`
            }"
          >
            <span v-for="n in 20" :key="n" class="odo-num">{{ (n - 1) % 10 }}</span>
          </span>
        </span>
      </template>
    </span>
  </span>
</template>

<style scoped>
/*
 * Host pages have rules like `.card span { font-size: 12px; color: grey; display: block }`
 * that would leak into the inner spans. Reset them so the number always looks like the
 * surrounding text.
 */
.odo,
.odo-visual,
.odo-digit,
.odo-reel,
.odo-num,
.odo-sep {
  font: inherit;
  color: inherit;
  letter-spacing: inherit;
  text-transform: none;
  opacity: 1;
}

.odo {
  display: inline;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.odo-visual {
  display: inline-flex;
  align-items: baseline;
}

/*
 * Each digit window is exactly one line tall (1lh), so the number never changes the
 * surrounding layout. Fallback for browsers without the lh unit: 1.2em.
 */
.odo-digit {
  display: inline-block;
  height: 1.2em;
  line-height: 1.2;
  overflow: clip;
  vertical-align: baseline;
}

.odo-reel {
  display: flex;
  flex-direction: column;
  transform: translateY(calc(var(--pos, 0) * -1.2em));
  transition: transform 820ms cubic-bezier(0.16, 1, 0.3, 1);
  transition-delay: var(--delay, 0ms);
  will-change: transform;
}

.odo-num {
  display: block;
  height: 1.2em;
  line-height: 1.2;
}

.odo-sep {
  display: inline-block;
}

@supports (height: 1lh) {
  .odo-digit {
    height: 1lh;
    line-height: inherit;
  }

  .odo-reel {
    transform: translateY(calc(var(--pos, 0) * -1lh));
  }

  .odo-num {
    height: 1lh;
    line-height: inherit;
  }
}

.odo.is-static .odo-reel,
.odo.is-snap .odo-reel {
  transition: none;
}

@media (prefers-reduced-motion: reduce) {
  .odo-reel {
    transition: none;
  }
}
</style>
