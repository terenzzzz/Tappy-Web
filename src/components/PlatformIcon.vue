<script setup>
import { computed } from "vue";

const props = defineProps({
  /** macos / windows / linux (case-insensitive; also accepts macOS / Windows labels). */
  platform: { type: String, default: "" },
  size: { type: Number, default: 14 }
});

// Each glyph has a different intrinsic bounding box, so tune the viewBox per icon
// so all of them render at the same visual size inside the same square box.
const VIEWBOXES = {
  apple: "-1.5 -1.5 27 27",
  windows: "-2 -2 28 28",
  linux: "1 1 22 22"
};

const kind = computed(() => {
  const p = String(props.platform || "").toLowerCase();
  if (/mac|darwin|os\s?x|ios/.test(p)) return "apple";
  if (/win/.test(p)) return "windows";
  if (/linux|ubuntu|debian|arch/.test(p)) return "linux";
  return "";
});
</script>

<template>
  <svg
    v-if="kind"
    class="platform-icon"
    :width="size"
    :height="size"
    :viewBox="VIEWBOXES[kind]"
    fill="currentColor"
    aria-hidden="true"
    focusable="false"
  >
    <!-- Apple -->
    <path
      v-if="kind === 'apple'"
      d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"
    />
    <!-- Windows -->
    <path
      v-else-if="kind === 'windows'"
      d="M0 3.449L9.75 2.1v9.451H0m10.949-9.602L24 0v11.4H10.949M0 12.6h9.75v9.451L0 20.699M10.949 12.6H24V24l-12.9-1.801"
    />
    <!-- Linux: terminal glyph -->
    <path
      v-else
      fill-rule="evenodd"
      d="M4 3h16a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm2.3 5.3a1 1 0 0 0 0 1.4L8.6 12l-2.3 2.3a1 1 0 1 0 1.4 1.4l3-3a1 1 0 0 0 0-1.4l-3-3a1 1 0 0 0-1.4 0zM12 15a1 1 0 1 0 0 2h5a1 1 0 1 0 0-2z"
    />
  </svg>
</template>

<style scoped>
.platform-icon {
  flex-shrink: 0;
  display: inline-block;
  vertical-align: -2px;
  overflow: visible;
}
</style>
