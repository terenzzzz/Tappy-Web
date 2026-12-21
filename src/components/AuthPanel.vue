<script setup>
import { computed, nextTick, reactive, ref } from "vue";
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

const touched = reactive({ username: false, password: false, email: false });
const submitted = ref(false);
const formEl = ref(null);

const isRegister = computed(() => tab.value === "register");

const fieldErrors = computed(() => {
  const name = username.value.trim();
  const pwd = password.value;
  const mail = email.value.trim();
  const errors = { username: "", password: "", email: "" };

  if (!name) {
    errors.username = isRegister.value ? "请输入用户名" : "请输入用户名或邮箱";
  } else if (isRegister.value) {
    if (name.length < 2 || name.length > 64) {
      errors.username = "用户名长度需为 2–64 个字符";
    } else if (!/^[a-zA-Z0-9_\-.]+$/.test(name)) {
      errors.username = "用户名仅允许字母、数字以及 _ - .";
    }
  }

  if (!pwd) {
    errors.password = "请输入密码";
  } else if (isRegister.value) {
    if (pwd.length < 6) {
      errors.password = `密码至少需要 6 位，还差 ${6 - pwd.length} 位`;
    } else if (pwd.length > 128) {
      errors.password = "密码最长 128 个字符";
    } else if (!/[a-zA-Z]/.test(pwd)) {
      errors.password = "密码需至少包含一个英文字母";
    }
  }

  if (isRegister.value) {
    if (!mail) {
      errors.email = "请输入邮箱";
    } else if (mail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) {
      errors.email = "邮箱格式不正确";
    }
  }

  return errors;
});

// Conflicts reported by the server (username / email already taken), bound to the value that was rejected.
const serverErrors = reactive({
  username: { value: "", message: "" },
  email: { value: "", message: "" }
});

function currentValue(field) {
  return field === "email" ? email.value.trim() : username.value.trim();
}

function shownError(field) {
  const server = serverErrors[field];
  if (server && server.message && server.value === currentValue(field)) {
    return server.message;
  }
  if (isRegister.value && field === "password" && password.value) {
    return fieldErrors.value.password;
  }
  if (isRegister.value && field === "email" && email.value.trim()) {
    return fieldErrors.value.email;
  }
  if (isRegister.value && field === "username" && username.value.trim()) {
    return fieldErrors.value.username;
  }
  return touched[field] || submitted.value ? fieldErrors.value[field] : "";
}

const hasErrors = computed(() => Object.values(fieldErrors.value).some(Boolean));

function resetValidation() {
  touched.username = false;
  touched.password = false;
  touched.email = false;
  submitted.value = false;
}

function switchTab(next) {
  tab.value = next;
  message.value = null;
  apiKeyOnce.value = null;
  resetValidation();
  if (next === "register") {
    void nextTick(() => formEl.value?.querySelector('input[type="email"]')?.focus());
  }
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
    const text = humanizeError(err);
    if (tab.value === "register" && /邮箱已被注册/.test(text)) {
      serverErrors.email = { value: email.value.trim(), message: text };
      message.value = null;
    } else if (tab.value === "register" && /用户名已被占用/.test(text)) {
      serverErrors.username = { value: username.value.trim(), message: text };
      message.value = null;
    } else {
      message.value = text;
    }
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

async function onFormSubmit(e) {
  e.preventDefault();
  if (busy.value) return;
  submitted.value = true;
  if (hasErrors.value) {
    messageTone.value = "error";
    message.value = null;
    await nextTick();
    formEl.value?.querySelector('input[aria-invalid="true"]')?.focus();
    return;
  }
  void submit();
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
        <img class="auth-logo" src="/logo.png" width="56" height="56" alt="Tappy" />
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

        <form ref="formEl" class="auth-form" novalidate @submit="onFormSubmit">
          <div v-if="!apiKeyOnce" class="auth-fields">
            <label v-if="isRegister" class="field auth-field-enter">
              <span>邮箱</span>
              <input
                v-model="email"
                :class="{ 'is-invalid': shownError('email') }"
                :aria-invalid="shownError('email') ? 'true' : 'false'"
                type="email"
                placeholder="you@example.com"
                autocomplete="email"
                @blur="touched.email = true"
              />
              <small v-if="shownError('email')" class="field-msg is-error" role="alert">
                {{ shownError("email") }}
              </small>
            </label>

            <label class="field">
              <span>{{ isRegister ? "用户名" : "用户名或邮箱" }}</span>
              <input
                v-model="username"
                :class="{ 'is-invalid': shownError('username') }"
                :aria-invalid="shownError('username') ? 'true' : 'false'"
                :placeholder="isRegister ? 'yourname' : 'yourname 或 you@example.com'"
                autocapitalize="off"
                autocorrect="off"
                spellcheck="false"
                autocomplete="username"
                autofocus
                @blur="touched.username = true"
              />
              <small v-if="shownError('username')" class="field-msg is-error" role="alert">
                {{ shownError("username") }}
              </small>
            </label>

            <label class="field">
              <span>密码</span>
              <input
                v-model="password"
                :class="{ 'is-invalid': shownError('password') }"
                :aria-invalid="shownError('password') ? 'true' : 'false'"
                type="password"
                :placeholder="isRegister ? '至少 6 位' : '请输入密码'"
                :autocomplete="tab === 'login' ? 'current-password' : 'new-password'"
                @blur="touched.password = true"
              />
              <small v-if="shownError('password')" class="field-msg is-error" role="alert">
                {{ shownError("password") }}
              </small>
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
            :disabled="busy"
          >
            {{ busy ? "请稍候…" : tab === "login" ? "登录" : "创建账号" }}
          </button>
        </form>
      </div>
    </div>

    <SiteFooter />
  </div>
</template>
