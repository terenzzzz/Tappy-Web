<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import PlatformIcon from "./PlatformIcon.vue";

const props = defineProps({
  modelValue: { type: String, default: "" },
  /** [{ value, title, platform, platformRaw }] — the "all devices" row is added here. */
  options: { type: Array, default: () => [] },
  label: { type: String, default: "按设备筛选" },
  allLabel: { type: String, default: "全部设备" },
  /** Always use the custom dropdown (skip inline segmented switch). */
  forceDropdown: { type: Boolean, default: false }
});

const emit = defineEmits(["update:modelValue"]);

const rootRef = ref(null);
const listRef = ref(null);
const open = ref(false);
const alignRight = ref(false);
const activeIndex = ref(0);
const MAX_INLINE_DEVICES = 3;

const measureRef = ref(null);
const fits = ref(true);
let resizeObserver = null;
let mutationObserver = null;
const observed = new WeakSet();

const useInline = computed(
  () =>
    !props.forceDropdown &&
    props.options.length <= MAX_INLINE_DEVICES &&
    fits.value
);

/** Inline mode only when the switch fits on the SAME row as its siblings (no wrapping). */
function measure() {
  if (props.forceDropdown) {
    fits.value = false;
    return;
  }
  const measurer = measureRef.value;
  const root = rootRef.value;
  const parent = root?.parentElement;
  if (!measurer || !parent) return;

  const style = getComputedStyle(parent);
  const gap = parseFloat(style.columnGap) || parseFloat(style.gap) || 0;
  const siblings = [...parent.children].filter(
    (el) => el !== root && el.offsetWidth > 0
  );
  const used = siblings.reduce((sum, el) => sum + el.offsetWidth + gap, 0);
  fits.value = used + measurer.offsetWidth <= parent.clientWidth;
  observeSiblings(parent, root);
}

function observeSiblings(parent, root) {
  if (!resizeObserver) return;
  for (const el of parent.children) {
    if (el !== root && !observed.has(el)) {
      observed.add(el);
      resizeObserver.observe(el);
    }
  }
}

const uid = `device-select-${Math.random().toString(36).slice(2, 8)}`;

const items = computed(() => [
  { value: "", title: props.allLabel, platform: "", platformRaw: "", isAll: true },
  ...props.options
]);

const selectedIndex = computed(() => {
  const i = items.value.findIndex((item) => item.value === props.modelValue);
  return i >= 0 ? i : 0;
});
const selected = computed(() => items.value[selectedIndex.value]);

function openMenu() {
  if (open.value) return;
  alignRight.value = false;
  open.value = true;
  activeIndex.value = selectedIndex.value;
  nextTick(() => {
    // Flip to right-aligned when the menu would overflow the viewport.
    const rect = listRef.value?.getBoundingClientRect();
    if (rect && rect.right > window.innerWidth - 8) alignRight.value = true;
    scrollActiveIntoView();
  });
}

function closeMenu(focusButton = false) {
  if (!open.value) return;
  open.value = false;
  if (focusButton) rootRef.value?.querySelector(".device-dd-btn")?.focus();
}

function toggle() {
  if (open.value) closeMenu();
  else openMenu();
}

function choose(index) {
  const item = items.value[index];
  if (!item) return;
  emit("update:modelValue", item.value);
  closeMenu(true);
}

function scrollActiveIntoView() {
  listRef.value
    ?.querySelector(`[data-index="${activeIndex.value}"]`)
    ?.scrollIntoView({ block: "nearest" });
}

function move(delta) {
  const n = items.value.length;
  activeIndex.value = (activeIndex.value + delta + n) % n;
  nextTick(scrollActiveIntoView);
}

function onButtonKeydown(e) {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    if (!open.value) openMenu();
    else move(e.key === "ArrowDown" ? 1 : -1);
  } else if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    if (!open.value) openMenu();
    else choose(activeIndex.value);
  } else if (e.key === "Escape" && open.value) {
    e.preventDefault();
    closeMenu(true);
  } else if (e.key === "Home" && open.value) {
    e.preventDefault();
    activeIndex.value = 0;
    nextTick(scrollActiveIntoView);
  } else if (e.key === "End" && open.value) {
    e.preventDefault();
    activeIndex.value = items.value.length - 1;
    nextTick(scrollActiveIntoView);
  } else if (e.key === "Tab") {
    closeMenu();
  }
}

function onDocPointerDown(e) {
  if (open.value && rootRef.value && !rootRef.value.contains(e.target)) {
    closeMenu();
  }
}

onMounted(() => {
  document.addEventListener("pointerdown", onDocPointerDown);
  measure();
  if (typeof ResizeObserver !== "undefined") {
    resizeObserver = new ResizeObserver(measure);
    if (rootRef.value?.parentElement) resizeObserver.observe(rootRef.value.parentElement);
    if (measureRef.value) resizeObserver.observe(measureRef.value);
  }
  // e.g. the "回到今天" button appearing/disappearing (inside .date-nav-group) changes free space.
  if (typeof MutationObserver !== "undefined" && rootRef.value?.parentElement) {
    mutationObserver = new MutationObserver(measure);
    mutationObserver.observe(rootRef.value.parentElement, { childList: true, subtree: true });
  }
});
onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", onDocPointerDown);
  resizeObserver?.disconnect();
  mutationObserver?.disconnect();
});
watch(
  () => props.options,
  () => {
    if (activeIndex.value >= items.value.length) activeIndex.value = 0;
    nextTick(measure);
  },
  { deep: true }
);
watch(useInline, (inline) => {
  if (inline) open.value = false;
});
</script>

<template>
  <div
    ref="rootRef"
    class="device-dd"
    :class="{ 'is-open': open, 'is-align-right': alignRight, 'is-inline': useInline }"
  >
    <!-- Hidden clone used only to measure whether the inline switch fits. -->
    <div ref="measureRef" class="device-seg device-seg-measure" aria-hidden="true">
      <span v-for="item in items" :key="`m-${item.value || '__all__'}`" class="device-seg-item">
        <PlatformIcon v-if="item.platformRaw" :platform="item.platformRaw" :size="14" />
        <span>{{ item.title }}</span>
      </span>
    </div>

    <div v-if="useInline" class="device-seg" role="radiogroup" :aria-label="label">
      <button
        v-for="item in items"
        :key="item.value || '__all__'"
        type="button"
        class="device-seg-item"
        role="radio"
        :aria-checked="item.value === modelValue"
        :title="item.platform ? `${item.title} · ${item.platform}` : item.title"
        @click="emit('update:modelValue', item.value)"
      >
        <PlatformIcon v-if="item.platformRaw" :platform="item.platformRaw" :size="14" />
        <span>{{ item.title }}</span>
      </button>
    </div>

    <button
      v-else
      type="button"
      class="device-dd-btn"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :aria-controls="`${uid}-list`"
      :aria-label="`${label}：${selected.title}`"
      @click="toggle"
      @keydown="onButtonKeydown"
    >
      <PlatformIcon
        v-if="selected.platformRaw"
        :platform="selected.platformRaw"
        :size="14"
      />
      <span class="device-dd-btn-text">{{ selected.title }}</span>
      <svg
        class="device-dd-caret"
        width="10"
        height="7"
        viewBox="0 0 12 8"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M1.5 1.75 6 6.25l4.5-4.5"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </button>

    <Transition name="device-dd-pop">
      <ul
        v-if="open && !useInline"
        :id="`${uid}-list`"
        ref="listRef"
        class="device-dd-menu"
        role="listbox"
        :aria-label="label"
      >
        <li
          v-for="(item, index) in items"
          :key="item.value || '__all__'"
          :data-index="index"
          class="device-dd-item"
          :class="{
            'is-active': index === activeIndex,
            'is-selected': item.value === modelValue
          }"
          role="option"
          :aria-selected="item.value === modelValue"
          @pointerenter="activeIndex = index"
          @click="choose(index)"
        >
          <span class="device-dd-item-icon" aria-hidden="true">
            <PlatformIcon v-if="item.platformRaw" :platform="item.platformRaw" :size="16" />
            <svg
              v-else
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <rect x="3" y="4" width="18" height="12" rx="2" />
              <path d="M8 20h8M12 16v4" />
            </svg>
          </span>
          <span class="device-dd-item-copy">
            <strong>{{ item.title }}</strong>
            <span v-if="item.platform">{{ item.platform }}</span>
          </span>
          <svg
            v-if="item.value === modelValue"
            class="device-dd-check"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.4"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          </svg>
        </li>
      </ul>
    </Transition>
  </div>
</template>
