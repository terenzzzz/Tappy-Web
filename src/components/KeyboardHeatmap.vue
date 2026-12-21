<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { getKeyboardRows } from "../keyboardLayout.js";
import { formatNumber } from "../api.js";
import AnimatedNumber from "./AnimatedNumber.vue";

const props = defineProps({
  counts: { type: Array, default: () => [] },
  /** "macos" | "windows" | "linux" (or "" to use the layout default). */
  platform: { type: String, default: "" }
});

const selectedCode = ref(null);

function heatLevel(count, max) {
  if (count <= 0 || max <= 0) return 0;
  const ratio = count / max;
  if (ratio < 0.15) return 1;
  if (ratio < 0.35) return 2;
  if (ratio < 0.65) return 3;
  return 4;
}

const rows = computed(() => getKeyboardRows(props.platform));
const map = computed(() => new Map(props.counts.map((c) => [c.keyCode, c.count])));
const max = computed(() => props.counts.reduce((m, c) => Math.max(m, c.count), 0));
const selectedCount = computed(() =>
  selectedCode.value == null ? 0 : (map.value.get(selectedCode.value) ?? 0)
);
const selectedLabel = computed(() => {
  if (selectedCode.value == null) return "";
  return (
    rows.value.flat().find((k) => k.code === selectedCode.value)?.label ??
    props.counts.find((c) => c.keyCode === selectedCode.value)?.keyName ??
    `Key ${selectedCode.value}`
  );
});

watch(
  () => props.platform,
  () => {
    selectedCode.value = null;
  }
);

function selectKey(code) {
  selectedCode.value = selectedCode.value === code ? null : code;
}

function clearOnBlankClick(event) {
  if (selectedCode.value == null) return;
  const target = event.target;
  if (!(target instanceof Element)) return;
  if (target.closest(".key") || target.closest(".key-detail")) return;
  selectedCode.value = null;
}

onMounted(() => {
  document.addEventListener("click", clearOnBlankClick);
});

onUnmounted(() => {
  document.removeEventListener("click", clearOnBlankClick);
});
</script>

<template>
  <div class="panel heatmap-panel">
    <div class="keyboard">
      <div
        v-for="(row, rowIndex) in rows"
        :key="rowIndex"
        class="keyboard-row"
      >
        <button
          v-for="key in row"
          :key="`${key.code}-${key.label}`"
          type="button"
          class="key"
          :class="[
            `level-${heatLevel(map.get(key.code) ?? 0, max)}`,
            { 'is-selected': selectedCode === key.code }
          ]"
          :style="{ '--w': key.width ?? 1 }"
          :title="`${key.label}: ${formatNumber(map.get(key.code) ?? 0)}`"
          :aria-pressed="selectedCode === key.code"
          @click="selectKey(key.code)"
        >
          {{ key.label }}
        </button>
      </div>
    </div>
    <div v-if="selectedCode != null" class="key-detail">
      <span>
        已选 <strong>{{ selectedLabel }}</strong>
      </span>
      <span>
        <strong><AnimatedNumber :value="selectedCount" /></strong> 次
      </span>
    </div>
  </div>
</template>
