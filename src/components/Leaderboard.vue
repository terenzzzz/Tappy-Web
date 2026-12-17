<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { fetchLeaderboard, humanizeError, offsetDay, todayISO } from "../api.js";
import AnimatedNumber from "./AnimatedNumber.vue";

const props = defineProps({
  /** Bump to force a reload (e.g. after settings changed). */
  refreshKey: { type: Number, default: 0 }
});

const emit = defineEmits(["open-settings"]);

const period = ref("day");
const metric = ref("keyboard");
const data = ref(null);
const loading = ref(true);
const error = ref("");

const optedIn = computed(() => Boolean(data.value?.leaderboard?.opt_in));
const entries = computed(() => data.value?.entries ?? []);
const me = computed(() => data.value?.me ?? null);
const meOutsideList = computed(
  () => me.value && !entries.value.some((row) => row.isMe)
);
const topTotal = computed(() => Math.max(1, entries.value[0]?.total ?? 1));
const periodLabel = computed(() => (period.value === "day" ? "今天" : "近 7 天"));
const isMouse = computed(() => metric.value === "mouse");
const metricName = computed(() => (isMouse.value ? "鼠标点击" : "按键"));

const queryDay = ref(todayISO());
const dateLabel = computed(() => {
  const end = queryDay.value;
  if (period.value === "day") return end;
  return `${offsetDay(end, -6)} ~ ${end}`;
});

function share(total) {
  return Math.max(0.02, total / topTotal.value);
}

async function load() {
  try {
    const day = todayISO();
    data.value = await fetchLeaderboard(period.value, day, 100, metric.value);
    queryDay.value = day;
    error.value = "";
  } catch (err) {
    error.value = humanizeError(err, "排行榜加载失败");
  } finally {
    loading.value = false;
  }
}

function selectPeriod(next) {
  if (period.value === next) return;
  period.value = next;
  loading.value = true;
  void load();
}

function selectMetric(next) {
  if (metric.value === next) return;
  metric.value = next;
  loading.value = true;
  void load();
}

let timer = 0;
onMounted(() => {
  void load();
  timer = window.setInterval(() => void load(), 30000);
});
onUnmounted(() => window.clearInterval(timer));

watch(
  () => props.refreshKey,
  () => void load()
);
</script>

<template>
  <div class="section-header leaderboard-header">
    <div class="section-heading">
      <span class="section-eyebrow">Leaderboard</span>
      <h2 class="section-title">排行榜</h2>
      <span class="leaderboard-date">{{ dateLabel }}</span>
    </div>
    <div class="leaderboard-controls">
      <div class="segmented" role="group" aria-label="排行榜类型">
        <button type="button" :aria-pressed="metric === 'keyboard'" @click="selectMetric('keyboard')">
          键盘
        </button>
        <button type="button" :aria-pressed="metric === 'mouse'" @click="selectMetric('mouse')">
          鼠标
        </button>
      </div>
      <div class="segmented" role="group" aria-label="排行榜时间范围">
        <button type="button" :aria-pressed="period === 'day'" @click="selectPeriod('day')">
          今天
        </button>
        <button type="button" :aria-pressed="period === 'week'" @click="selectPeriod('week')">
          7 天
        </button>
      </div>
    </div>
  </div>

  <div class="panel leaderboard-panel">
    <p v-if="error && !data" class="chart-empty">{{ error }}</p>
    <p v-else-if="loading && !data" class="chart-empty">加载中…</p>
    <template v-else>
      <div v-if="!optedIn" class="leaderboard-optin">
        <span class="leaderboard-optin-copy">
          <strong>你还没有加入排行榜</strong>
          <span>加入后才会出现在榜单中，可选择匿名显示。</span>
        </span>
        <button type="button" class="leaderboard-optin-btn" @click="emit('open-settings')">
          去设置
        </button>
      </div>

      <p v-if="!entries.length" class="chart-empty">
        {{ periodLabel }}还没有参与者的{{ metricName }}记录
      </p>
      <ol v-else class="leaderboard-list" :aria-label="`${periodLabel}${metricName}排行榜`">
        <li
          v-for="(row, index) in entries"
          :key="`${metric}-${index}`"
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
            <i :style="{ '--p': String(share(row.total)) }" />
          </span>
          <span class="leaderboard-count"><AnimatedNumber :value="row.total" /></span>
        </li>
        <li v-if="meOutsideList" class="is-me is-detached">
          <span class="leaderboard-rank">{{ me.rank }}</span>
          <span class="leaderboard-name">
            <span class="leaderboard-name-text" :class="{ 'is-anon': me.anonymous }">
              {{ me.name }}
            </span>
            <em class="leaderboard-me-tag">我</em>
          </span>
          <span class="leaderboard-bar" aria-hidden="true">
            <i :style="{ '--p': String(share(me.total)) }" />
          </span>
          <span class="leaderboard-count"><AnimatedNumber :value="me.total" /></span>
        </li>
      </ol>

      <p v-if="optedIn && !me && entries.length" class="leaderboard-note">
        {{ periodLabel }}你还没有{{ metricName }}记录，{{ isMouse ? "点几下鼠标" : "敲几下键盘" }}就会上榜。
      </p>
      <p v-if="data?.participants" class="leaderboard-note">
        共 {{ data.participants }} 位参与者
      </p>
    </template>
  </div>
</template>
