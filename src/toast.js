import { ref } from "vue";

const message = ref("");
const visible = ref(false);
let hideTimer = 0;

export function useToastState() {
  return { message, visible };
}

export function showToast(text, durationMs = 1800) {
  message.value = text;
  visible.value = true;
  window.clearTimeout(hideTimer);
  hideTimer = window.setTimeout(() => {
    visible.value = false;
  }, durationMs);
}
