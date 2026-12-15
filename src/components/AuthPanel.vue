<script setup>
import { computed, ref } from "vue";
import { humanizeError, login, signup } from "../api.js";
import { loadSettings, saveSettings } from "../settings.js";
import SiteFooter from "./SiteFooter.vue";

const emit = defineEmits(["success"]);

const initial = loadSettings();
const tab = ref("login");
const username = ref(initial.username);
const password = ref("");
const email = ref("");
const message = ref(null);
const messageTone = ref("ok");
const apiKeyOnce = ref(null);
const busy = ref(false);

const canSubmit = computed(
  () => Boolean(username.value.trim()) && password.value.length >= 6 && !busy.value
);

function switchTab(next) {
  tab.value = next;
  message.value = null;
  apiKeyOnce.value = null;
}

async function submit() {
  busy.value = true;
  message.value = null;
  apiKeyOnce.value = null;
  try {
    const result =
      tab.value === "login"
        ? await login(username.value.trim(), password.value)
        : await signup(
            username.value.trim(),
            password.value,
            email.value.trim() || undefined
          );

    saveSettings({
      token: result.token,
      apiKey: result.api_key || loadSettings().apiKey,
      username: result.user.username
    });

    if (result.api_key) {
      apiKeyOnce.value = result.api_key;
      messageTone.value = "ok";
      message.value =
        "注册成功。将下方 API Key 导入客户端配置即可完成设置，之后会自动同步。";
    } else {
      messageTone.value = "ok";
      message.value = "登录成功";
      emit("success");
    }
  } catch (err) {
    messageTone.value = "error";
    message.value = humanizeError(err);
  } finally {
    busy.value = false;
  }
}

async function copyApiKey() {
  if (!apiKeyOnce.value) return;
  try {
    await navigator.clipboard.writeText(apiKeyOnce.value);
    messageTone.value = "ok";
    message.value = "API Key 已复制，可进入仪表盘";
  } catch {
    messageTone.value = "error";
    message.value = "复制失败，请手动选中复制";
  }
}

function onFormSubmit(e) {
  e.preventDefault();
  if (canSubmit.value) void submit();
}
</script>

<template>
  <div class="auth-screen">
    <div class="auth-glow auth-glow-a" aria-hidden="true" />
    <div class="auth-glow auth-glow-b" aria-hidden="true" />
    <div class="auth-keys" aria-hidden="true">
      <span class="auth-key-chip auth-key-1">⌘</span>
      <span class="auth-key-chip auth-key-2">⌥</span>
      <span class="auth-key-chip auth-key-3">A</span>
      <span class="auth-key-chip auth-key-4">S</span>
      <span class="auth-key-chip auth-key-5">⏎</span>
    </div>

    <div class="auth-shell">
      <header class="auth-hero">
        <img class="auth-logo" src="/logo.png" width="56" height="56" alt="" />
        <div class="auth-hero-copy">
          <p class="auth-kicker">Keyboard analytics</p>
          <h1 class="auth-brand">Tappy</h1>
          <p class="auth-desc">登录后查看云端按键统计与趋势</p>
        </div>
      </header>

      <div class="auth-card">
        <p class="auth-status-link">
          <a href="/">产品介绍</a>
          <span class="auth-link-sep" aria-hidden="true">·</span>
          <a href="/guide">使用教程</a>
          <span class="auth-link-sep" aria-hidden="true">·</span>
          <a href="/status">系统状态</a>
        </p>
        <div
          v-if="!apiKeyOnce"
          class="auth-tabs"
          role="tablist"
          aria-label="账号方式"
        >
          <button
            type="button"
            role="tab"
            :aria-selected="tab === 'login'"
            :class="{ 'is-active': tab === 'login' }"
            @click="switchTab('login')"
          >
            登录
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="tab === 'register'"
            :class="{ 'is-active': tab === 'register' }"
            @click="switchTab('register')"
          >
            注册
          </button>
        </div>

        <form class="auth-form" @submit="onFormSubmit">
          <div v-if="!apiKeyOnce" class="auth-fields">
            <label class="field">
              <span>用户名</span>
              <input
                v-model="username"
                placeholder="yourname"
                autocapitalize="off"
                autocorrect="off"
                spellcheck="false"
                autocomplete="username"
                autofocus
              />
            </label>

            <label class="field">
              <span>密码</span>
              <input
                v-model="password"
                type="password"
                placeholder="至少 6 位"
                :autocomplete="tab === 'login' ? 'current-password' : 'new-password'"
              />
            </label>

            <label v-if="tab === 'register'" class="field auth-field-enter">
              <span>邮箱（可选）</span>
              <input
                v-model="email"
                type="email"
                placeholder="you@example.com"
                autocomplete="email"
              />
            </label>
          </div>

          <p
            v-if="message"
            class="auth-msg"
            :class="messageTone === 'error' ? 'is-error' : 'is-ok'"
          >
            {{ message }}
          </p>

          <div v-if="apiKeyOnce" class="api-key-once">
            <p class="api-key-once-label">API Key（全平台通用）</p>
            <code>{{ apiKeyOnce }}</code>
            <div class="api-key-once-actions">
              <button type="button" class="ghost-btn" @click="copyApiKey">复制 Key</button>
              <button type="button" class="auth-submit" @click="emit('success')">
                进入仪表盘
              </button>
            </div>
          </div>

          <button
            v-else
            type="submit"
            class="auth-submit"
            :disabled="!canSubmit"
          >
            {{ busy ? "请稍候…" : tab === "login" ? "登录" : "创建账号" }}
          </button>
        </form>
      </div>
    </div>

    <SiteFooter />
  </div>
</template>
