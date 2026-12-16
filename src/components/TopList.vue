<script setup>
import { computed } from "vue";
import AnimatedNumber from "./AnimatedNumber.vue";

const props = defineProps({
  items: { type: Array, default: () => [] }
});

const podium = computed(() => {
  const top = props.items.slice(0, 3);
  const slots = [];
  if (top[1]) slots.push({ item: top[1], rank: 2 });
  if (top[0]) slots.push({ item: top[0], rank: 1 });
  if (top[2]) slots.push({ item: top[2], rank: 3 });
  return slots;
});

const rest = computed(() =>
  props.items.slice(3).map((item, index) => ({
    item,
    rank: index + 4
  }))
);

const rowCount = computed(() => Math.max(1, Math.ceil(rest.value.length / 2)));
</script>

<template>
  <div class="panel">
    <p v-if="items.length === 0" class="chart-empty">今天还没有按键记录</p>
    <template v-else>
      <div class="podium" aria-label="前三名">
        <div
          v-for="slot in podium"
          :key="slot.item.keyCode"
          class="podium-slot"
          :class="`rank-${slot.rank}`"
        >
          <div class="podium-card">
            <span v-if="slot.rank === 1" class="podium-crown" aria-hidden="true">
              <svg viewBox="0 0 64 40" width="36" height="22">
                <path
                  fill="currentColor"
                  d="M6 30.5 12.5 14l9.2 10.4L32 6l10.3 18.4L51.5 14 58 30.5c.6 1.5-.5 3.1-2.1 3.1H8.1c-1.6 0-2.7-1.6-2.1-3.1Z"
                />
                <circle cx="12.5" cy="12.2" r="3.2" fill="currentColor" />
                <circle cx="32" cy="5.2" r="3.6" fill="currentColor" />
                <circle cx="51.5" cy="12.2" r="3.2" fill="currentColor" />
                <rect x="9" y="31.5" width="46" height="5.5" rx="2" fill="currentColor" />
              </svg>
            </span>
            <span
              v-if="slot.rank === 2 || slot.rank === 3"
              class="podium-medal-icon"
              :class="`is-${slot.rank}`"
              aria-hidden="true"
            >
              <svg viewBox="0 0 48 56" width="34" height="40">
                <path
                  class="medal-ribbon-l"
                  d="M14 2h8l2.5 18H16.5L14 2Z"
                />
                <path
                  class="medal-ribbon-r"
                  d="M26 2h8l-2.5 18H23.5L26 2Z"
                />
                <circle class="medal-disc-outer" cx="24" cy="34" r="16" />
                <circle class="medal-disc-inner" cx="24" cy="34" r="11.5" />
                <text
                  x="24"
                  y="39"
                  text-anchor="middle"
                  class="medal-rank"
                >{{ slot.rank }}</text>
              </svg>
            </span>
            <span v-else class="podium-medal">{{ slot.rank }}</span>
            <span class="podium-key">{{ slot.item.keyName }}</span>
            <span class="podium-count"><AnimatedNumber :value="slot.item.count" /></span>
          </div>
          <div class="podium-block">
            <span class="podium-block-label">{{ slot.rank === 1 ? "冠军" : slot.rank === 2 ? "亚军" : "季军" }}</span>
          </div>
        </div>
      </div>

      <ol
        v-if="rest.length"
        class="top-list"
        :style="{ '--top-rows': rowCount }"
      >
        <li
          v-for="(row, index) in rest"
          :key="row.item.keyCode"
          :class="{
            'is-first-row': index % rowCount === 0,
            'is-last-row': index % rowCount === rowCount - 1
          }"
        >
          <span class="rank">{{ row.rank }}</span>
          <span class="key-name">{{ row.item.keyName }}</span>
          <span class="count"><AnimatedNumber :value="row.item.count" /></span>
        </li>
      </ol>
    </template>
  </div>
</template>
