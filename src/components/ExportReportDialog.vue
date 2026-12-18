<script setup>
import { computed, ref, watch } from "vue";
import { offsetDay, todayISO } from "../api.js";
import DeviceSelect from "./DeviceSelect.vue";

const props = defineProps({
  open: { type: Boolean, required: true },
  /** Current dashboard day (YYYY-MM-DD). */
  day: { type: String, required: true },
  /** Current dashboard view: keyboard | mouse. */
  view: { type: String, default: "keyboard" },
  /** Current selected device id ("" = all). */
  deviceId: { type: String, default: "" },
  /** [{ value, title, platform, platformRaw }] */
  devices: { type: Array, default: () => [] },
  busy: { type: Boolean, default: false },
  /** 0–100 while exporting */
  progress: { type: Number, default: 0 },
  progressLabel: { type: String, default: "" }
});

const emit = defineEmits(["close", "confirm"]);

const today = todayISO();
const rangePreset = ref("current");
const from = ref(today);
const to = ref(today);
const content = ref("both");
const selectedDevice = ref("");

function formatDayLabel(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "今天";
  if (iso === todayISO()) return "今天";
  const [, m, d] = iso.split("-").map(Number);
  return `${m}月${d}日`;
}

const currentDayLabel = computed(() => formatDayLabel(props.day || todayISO()));

const PRESETS = computed(() => [
  { id: "current", label: currentDayLabel.value },
  { id: "7", label: "近 7 天" },
  { id: "30", label: "近 30 天" },
  { id: "custom", label: "自定义" }
]);

const CONTENT_OPTIONS = [
  { id: "both", label: "键盘 + 鼠标" },
  { id: "keyboard", label: "键盘" },
  { id: "mouse", label: "鼠标" }
];

/** Date inputs only for range / custom — not for the dashboard's current day. */
const showDateInputs = computed(() => rangePreset.value !== "current");

watch(
  () => props.open,
  (open) => {
    if (!open) return;
    const base = props.day || todayISO();
    rangePreset.value = "current";
    from.value = base;
    to.value = base;
    content.value = "both";
    selectedDevice.value = props.deviceId || "";
  }
);

watch(rangePreset, (preset) => {
  if (preset === "custom") return;
  const end = props.day && props.day <= today ? props.day : today;
  if (preset === "current") {
    from.value = end;
    to.value = end;
    return;
  }
  const days = preset === "7" ? 6 : 29;
  to.value = end;
  from.value = offsetDay(end, -days);
});

const rangeInvalid = computed(() => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from.value)) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(to.value)) return true;
  if (from.value > to.value) return true;
  if (to.value > today) return true;
  return false;
});

const rangeTooLong = computed(() => {
  if (rangeInvalid.value) return false;
  const [fy, fm, fd] = from.value.split("-").map(Number);
  const [ty, tm, td] = to.value.split("-").map(Number);
  const a = Date.UTC(fy, fm - 1, fd);
  const b = Date.UTC(ty, tm - 1, td);
  const days = Math.round((b - a) / 86400000) + 1;
  return days > 90;
});

const canConfirm = computed(
  () => !props.busy && !rangeInvalid.value && !rangeTooLong.value
);

const hint = computed(() => {
  if (rangeInvalid.value) return "请选择有效的起止日期（结束日不可晚于今天）";
  if (rangeTooLong.value) return "日期范围最多 90 天";
  if (from.value === to.value) return `将导出 ${from.value} 的报告图片`;
  return `将导出 ${from.value} 至 ${to.value} 的汇总报告`;
});

const progressPct = computed(() =>
  Math.max(0, Math.min(100, Math.round(Number(props.progress) || 0)))
);

function onFromInput(e) {
  rangePreset.value = "custom";
  from.value = e.target.value;
}

function onToInput(e) {
  rangePreset.value = "custom";
  to.value = e.target.value;
}

function confirm() {
  if (!canConfirm.value) return;
  emit("confirm", {
    from: from.value,
    to: to.value,
    view: content.value,
    deviceId: selectedDevice.value || ""
  });
}
</script>

<template>
  <div
    v-if="open"
    class="settings-backdrop export-dialog-backdrop"
    role="dialog"
    aria-modal="true"
    aria-labelledby="export-dialog-title"
    @click.self="!busy && emit('close')"
  >
    <div class="settings-panel export-dialog">
      <div class="settings-header">
        <div>
          <h2 id="export-dialog-title">导出报告</h2>
          <p class="settings-subtitle">选择范围后生成带 Tappy 水印的图片</p>
        </div>
        <button
          type="button"
          class="settings-close"
          aria-label="关闭"
          :disabled="busy"
          @click="emit('close')"
        >
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              d="M6 6l12 12M18 6L6 18"
            />
          </svg>
        </button>
      </div>

      <section class="export-field">
        <span class="export-field-label">日期范围</span>
        <div class="segmented export-segmented" role="group" aria-label="日期范围快捷选项">
          <button
            v-for="preset in PRESETS"
            :key="preset.id"
            type="button"
            :aria-pressed="rangePreset === preset.id"
            :disabled="busy"
            @click="rangePreset = preset.id"
          >
            {{ preset.label }}
          </button>
        </div>
        <div v-if="showDateInputs" class="export-date-row">
          <label class="export-date-field">
            <span>开始</span>
            <input
              type="date"
              class="export-input"
              :value="from"
              :max="to < today ? to : today"
              :disabled="busy"
              @change="onFromInput"
            />
          </label>
          <span class="export-date-sep" aria-hidden="true">—</span>
          <label class="export-date-field">
            <span>结束</span>
            <input
              type="date"
              class="export-input"
              :value="to"
              :min="from"
              :max="today"
              :disabled="busy"
              @change="onToInput"
            />
          </label>
        </div>
      </section>

      <section class="export-field">
        <span class="export-field-label">内容</span>
        <div class="segmented export-segmented" role="group" aria-label="报告内容">
          <button
            v-for="opt in CONTENT_OPTIONS"
            :key="opt.id"
            type="button"
            :aria-pressed="content === opt.id"
            :disabled="busy"
            @click="content = opt.id"
          >
            {{ opt.label }}
          </button>
        </div>
      </section>

      <section class="export-field">
        <span class="export-field-label">设备</span>
        <div class="export-device-wrap" :class="{ 'is-disabled': busy }">
          <DeviceSelect
            v-model="selectedDevice"
            :options="devices"
            force-dropdown
            label="选择设备"
          />
        </div>
      </section>

      <p
        v-if="!busy"
        class="export-hint"
        :data-tone="canConfirm ? 'ok' : 'warn'"
      >
        {{ hint }}
      </p>
      <div
        v-else
        class="export-progress"
        role="progressbar"
        :aria-valuenow="progressPct"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-label="progressLabel || '导出进度'"
      >
        <div class="export-progress-meta">
          <span>{{ progressLabel || "导出中…" }}</span>
          <span class="export-progress-pct">{{ progressPct }}%</span>
        </div>
        <div class="export-progress-track">
          <div
            class="export-progress-fill"
            :style="{ width: `${progressPct}%` }"
          />
        </div>
      </div>

      <div class="export-dialog-actions">
        <button
          type="button"
          class="ghost-btn"
          :disabled="busy"
          @click="emit('close')"
        >
          取消
        </button>
        <button
          type="button"
          class="settings-save"
          :disabled="!canConfirm"
          @click="confirm"
        >
          {{ busy ? "导出中…" : "生成图片" }}
        </button>
      </div>
    </div>
  </div>
</template>
