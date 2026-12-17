<script setup>
import { computed } from "vue";
import { getKeyboardRows } from "../keyboardLayout.js";
import { formatNumber } from "../api.js";
import AnimatedNumber from "./AnimatedNumber.vue";

const props = defineProps({
  counts: { type: Array, default: () => [] },
  selectedCode: { type: Number, default: null },
  /** "macos" | "windows" | "linux" (or "" to use the layout default). */
  platform: { type: String, default: "" }
});

const emit = defineEmits(["select"]);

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
  props.selectedCode == null ? null : (map.value.get(props.selectedCode) ?? 0)
);
const selectedLabel = computed(() => {
  if (props.selectedCode == null) return null;
  return (
    rows.value.flat().find((k) => k.code === props.selectedCode)?.label ??
    props.counts.find((c) => c.keyCode === props.selectedCode)?.keyName ??
    `Key ${props.selectedCode}`
  );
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
          @click="emit('select', key.code)"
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
        今日 <strong><AnimatedNumber :value="selectedCount ?? 0" /></strong> 次
      </span>
    </div>
  </div>
</template>
