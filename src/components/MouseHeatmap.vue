<script setup>
import { computed, ref } from "vue";
import { buildMouseParts } from "../mouseParts.js";
import AnimatedNumber from "./AnimatedNumber.vue";
import MouseFigure from "./MouseFigure.vue";

const props = defineProps({
  /** Response of GET /mouse: { clicks: {left,right,middle,back,forward,other,double?}, scroll: {up,down} } */
  data: { type: Object, default: null }
});

const parts = computed(() => buildMouseParts(props.data));
const isEmpty = computed(() => parts.value.every((p) => p.count <= 0));

const hovered = ref("");
</script>

<template>
  <div class="panel heatmap-panel">
    <p v-if="isEmpty" class="chart-empty">
      还没有鼠标记录。更新客户端并开启鼠标统计后会自动同步。
    </p>
    <div v-else class="mouse-heat-layout">
      <MouseFigure :parts="parts" :hovered="hovered" labels @hover="hovered = $event" />

      <ul class="mouse-heat-list">
        <li
          v-for="(p, i) in parts"
          :key="p.key"
          :class="{ 'is-active': hovered === p.key, 'is-group': i === 6 }"
          @mouseenter="hovered = p.key"
          @mouseleave="hovered = ''"
        >
          <span class="mouse-heat-swatch" :class="`level-${p.level}`" aria-hidden="true" />
          <span>{{ p.label }}</span>
          <span class="count"><AnimatedNumber :value="p.count" /></span>
        </li>
      </ul>
    </div>
  </div>
</template>
