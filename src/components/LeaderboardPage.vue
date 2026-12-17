<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { isLoggedIn, loadSettings, logout } from "../settings.js";
import Leaderboard from "./Leaderboard.vue";
import SettingsPanel from "./SettingsPanel.vue";
import SiteFooter from "./SiteFooter.vue";
import ThemeToggle from "./ThemeToggle.vue";
import ToastHost from "./ToastHost.vue";

const needsAuth = computed(() => !isLoggedIn());
const username = computed(() => loadSettings().username);
const usernameInitial = computed(() => {
  const name = (username.value || "").trim();
  return name ? name.charAt(0).toUpperCase() : "?";
});

const settingsOpen = ref(false);
const leaderboardTick = ref(0);
const navScrolled = ref(false);

watch(
  needsAuth,
  (need) => {
    if (need) window.location.replace("/login");
  },
  { immediate: true }
);

function updateNavScrolled() {
  navScrolled.value = window.scrollY > 12;
}

function handleLogout() {
  settingsOpen.value = false;
  logout();
  window.location.assign("/");
}

onMounted(() => {
  document.title = "排行榜 · Tappy";
  updateNavScrolled();
  window.addEventListener("scroll", updateNavScrolled, { passive: true });
});

onUnmounted(() => {
  window.removeEventListener("scroll", updateNavScrolled);
  document.title = "Tappy";
});
</script>

<template>
  <ToastHost />

  <div v-if="!needsAuth" class="app leaderboard-page">
    <header class="topbar-shell" :class="{ 'is-scrolled': navScrolled }">
      <div class="topbar">
        <div class="topbar-brand">
          <a class="brand-row brand-link" href="/">
            <img class="brand-logo" src="/logo.png" width="28" height="28" alt="" />
            <h1 class="brand">Tappy</h1>
          </a>
        </div>
        <div class="topbar-actions">
          <a class="ghost-btn" href="/dashboard">仪表盘</a>
          <ThemeToggle />
          <button
            v-if="username"
            type="button"
            class="user-account-btn"
            :title="`${username} · 账号设置`"
            :aria-label="`${username}，打开账号设置`"
            @click="settingsOpen = true"
          >
            <span class="user-avatar" aria-hidden="true">{{ usernameInitial }}</span>
            <span class="user-account-name">{{ username }}</span>
          </button>
          <button v-else type="button" class="ghost-btn" @click="settingsOpen = true">
            设置
          </button>
        </div>
      </div>
    </header>

    <div class="app-main">
      <section class="section">
        <Leaderboard
          :refresh-key="leaderboardTick"
          @open-settings="settingsOpen = true"
        />
      </section>

      <SettingsPanel
        :open="settingsOpen"
        @close="settingsOpen = false"
        @saved="settingsOpen = false"
        @logout="handleLogout"
        @leaderboard-changed="leaderboardTick += 1"
      />

      <SiteFooter />
    </div>
  </div>
</template>
