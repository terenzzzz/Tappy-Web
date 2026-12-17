import { ref } from "vue";

const THEME_KEY = "tappy.theme";

const darkQuery =
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-color-scheme: dark)")
    : null;

function readStored() {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "light" || v === "dark" ? v : null;
  } catch {
    return null;
  }
}

function systemTheme() {
  return darkQuery?.matches ? "dark" : "light";
}

/** 当前实际生效的主题："light" | "dark" */
export const theme = ref(readStored() || systemTheme());

function apply(value, forced) {
  if (forced) {
    document.documentElement.setAttribute("data-theme", value);
  } else {
    document.documentElement.removeAttribute("data-theme");
  }
  theme.value = value;
}

export function initTheme() {
  const stored = readStored();
  apply(stored || systemTheme(), Boolean(stored));
  // 没有手动选择时，跟随系统变化
  darkQuery?.addEventListener?.("change", () => {
    if (!readStored()) apply(systemTheme(), false);
  });
}

export function setTheme(value) {
  const next = value === "dark" ? "dark" : "light";
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    /* ignore */
  }
  apply(next, true);
}

export function toggleTheme() {
  setTheme(theme.value === "dark" ? "light" : "dark");
}
