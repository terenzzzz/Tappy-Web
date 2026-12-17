<script setup>
import { computed, onMounted, onUnmounted, ref } from "vue";
import { probeSystemStatus } from "../api.js";
import { isLoggedIn } from "../settings.js";
import SiteFooter from "./SiteFooter.vue";
import ThemeToggle from "./ThemeToggle.vue";

const loggedIn = computed(() => isLoggedIn());
const primaryHref = computed(() => (loggedIn.value ? "/dashboard" : "/login"));
const primaryLabel = computed(() => (loggedIn.value ? "仪表盘" : "登录"));

const loading = ref(true);
const refreshing = ref(false);
const result = ref(null);
const error = ref(null);
const navScrolled = ref(false);

let pollId = 0;

function updateNavScrolled() {
  navScrolled.value = window.scrollY > 12;
}

const overall = computed(() => {
  if (error.value && !result.value) return "down";
  if (!result.value) return "unknown";
  if (result.value.ok) return "ok";
  if (result.value.degraded) return "degraded";
  return "down";
});

const overallLabel = computed(() => {
  switch (overall.value) {
    case "ok":
      return "全部正常";
    case "degraded":
      return "部分异常";
    case "down":
      return "服务不可用";
    default:
      return "检查中";
  }
});

const checkedDisplay = computed(() => {
  const iso = result.value?.checkedAt;
  if (!iso) return "";
  return new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  }).format(new Date(iso));
});

async function load({ quiet = false } = {}) {
  if (quiet) refreshing.value = true;
  else loading.value = true;
  error.value = null;
  try {
    result.value = await probeSystemStatus();
  } catch (err) {
    error.value = err instanceof Error ? err.message : "状态检查失败";
  } finally {
    loading.value = false;
    refreshing.value = false;
  }
}

onMounted(() => {
  document.title = "系统状态 · Tappy";
  updateNavScrolled();
  window.addEventListener("scroll", updateNavScrolled, { passive: true });
  void load();
  pollId = window.setInterval(() => {
    void load({ quiet: true });
  }, 30000);
});

onUnmounted(() => {
  window.removeEventListener("scroll", updateNavScrolled);
  window.clearInterval(pollId);
  document.title = "Tappy";
});
</script>

<template>
  <div class="app status-page">
    <header class="topbar-shell" :class="{ 'is-scrolled': navScrolled }">
      <div class="topbar">
        <div class="topbar-brand">
          <a class="brand-row brand-link" href="/">
            <img class="brand-logo" src="/logo.png" width="28" height="28" alt="" />
            <h1 class="brand">Tappy</h1>
          </a>
        </div>
        <div class="topbar-actions">
          <button type="button" class="ghost-btn" :disabled="loading || refreshing" @click="load({ quiet: true })">
            {{ refreshing ? "刷新中…" : "刷新" }}
          </button>
          <ThemeToggle />
          <a class="ghost-btn" :href="primaryHref">{{ primaryLabel }}</a>
        </div>
      </div>
    </header>

    <div class="app-main">
      <section class="status-hero">
        <p class="status-eyebrow">系统状态</p>
        <div class="status-banner" :data-state="overall">
          <span class="status-dot" aria-hidden="true" />
          <h2 class="status-headline">{{ overallLabel }}</h2>
        </div>
        <p class="status-meta">
          <template v-if="checkedDisplay">最近检查 {{ checkedDisplay }} · </template>
          每 30 秒自动刷新
        </p>
        <p v-if="result?.apiBaseUrl" class="status-endpoint">
          API：<code>{{ result.apiBaseUrl }}</code>
        </p>
      </section>

      <p v-if="loading && !result" class="state-msg">正在检查服务…</p>

      <div v-else-if="error && !result" class="state-block">
        <p class="state-msg error">{{ error }}</p>
        <button type="button" class="retry-btn" @click="load()">重试</button>
      </div>

      <section v-else class="status-list" aria-label="检查项">
        <article
          v-for="check in result.checks"
          :key="check.id"
          class="status-card"
          :data-ok="check.ok === null ? 'skip' : check.ok ? 'yes' : 'no'"
        >
          <div class="status-card-top">
            <span class="status-card-dot" aria-hidden="true" />
            <h3 class="status-card-name">{{ check.name }}</h3>
            <span class="status-card-badge">
              {{ check.ok === null ? "跳过" : check.ok ? "正常" : "异常" }}
            </span>
          </div>
          <p class="status-card-detail">{{ check.detail }}</p>
          <p v-if="check.latencyMs != null" class="status-card-latency">
            延迟 {{ check.latencyMs }} ms
          </p>
        </article>
      </section>

      <SiteFooter />
    </div>
  </div>
</template>
