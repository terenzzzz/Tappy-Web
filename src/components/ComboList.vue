<script setup>
import { computed } from "vue";
import AnimatedNumber from "./AnimatedNumber.vue";

const props = defineProps({
  items: { type: Array, default: () => [] }
});

const rowCount = computed(() => Math.max(1, Math.ceil(props.items.length / 2)));
</script>

<template>
  <div class="panel">
    <p v-if="items.length === 0" class="chart-empty">
      暂无组合键记录。使用 ⌘ / ⌃ / ⌥ 快捷键后会自动统计。
    </p>
    <ol
      v-else
      class="top-list combo-list"
      :style="{ '--top-rows': rowCount }"
    >
      <li
        v-for="(item, index) in items"
        :key="item.comboId"
        :class="{
          'is-first-row': index % rowCount === 0,
          'is-last-row': index % rowCount === rowCount - 1
        }"
      >
        <span class="rank">{{ index + 1 }}</span>
        <span class="key-name combo-name">{{ item.comboName }}</span>
        <span class="count"><AnimatedNumber :value="item.count" /></span>
      </li>
    </ol>
  </div>
</template>
