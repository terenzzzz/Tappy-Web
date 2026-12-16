<script setup>
import { computed, onMounted, ref } from "vue";
import { authorizeClient, humanizeError } from "../api.js";
import { isLoggedIn, loadSettings, logout } from "../settings.js";
import AuthPanel from "./AuthPanel.vue";
import SiteFooter from "./SiteFooter.vue";
import ToastHost from "./ToastHost.vue";

/**
 * Desktop-client login (loopback + PKCE). The client opens
 *   /connect?redirect_uri=http://127.0.0.1:<port>/callback&state=...&code_challenge=...&code_challenge_method=S256
 * and this page, after the user clicks "authorize", sends the browser back to redirect_uri
 * with ?code=...&state=... (or ?error=access_denied&state=... on cancel).
 */
const params = new URLSearchParams(window.location.search);
const redirectUri = params.get("redirect_uri") || "";
const state = params.get("state") || "";
const codeChallenge = params.get("code_challenge") || "";
const method = params.get("code_challenge_method") || "";

function isLoopback(raw) {
  try {
    const url = new URL(raw);
    return (
      url.protocol === "http:" &&
      ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) &&
      !url.username &&
      !url.password &&
      !url.hash
    );
  } catch {
    return false;
  }
}

const requestError = computed(() => {
  if (!isLoopback(redirectUri)) return "回调地址无效（仅支持本机 127.0.0.1 / localhost）";
  if (state.length < 8 || state.length > 256) return "state 参数无效";
  if (method !== "S256" || !/^[A-Za-z0-9_-]{43}$/.test(codeChallenge)) {
    return "PKCE 参数无效";
  }
  return "";
});

const loggedIn = ref(isLoggedIn());
const username = computed(() => (loggedIn.value ? loadSettings().username : ""));
const phase = ref("ready"); // ready | working | done | denied | error
const errorMessage = ref("");
const sessionExpired = ref(false);

function backTo(extra) {
  const target = new URL(redirectUri);
  for (const [key, value] of Object.entries(extra)) target.searchParams.set(key, value);
  target.searchParams.set("state", state);
  return target.toString();
}

async function authorize() {
  phase.value = "working";
  errorMessage.value = "";
  try {
    const res = await authorizeClient({ redirectUri, state, codeChallenge });
    phase.value = "done";
    window.location.assign(res.redirect_url);
  } catch (err) {
    sessionExpired.value = err.status === 401;
    errorMessage.value = sessionExpired.value
      ? "登录已过期，请重新登录后再授权"
      : humanizeError(err, "授权失败");
    phase.value = "error";
  }
}

function deny() {
  phase.value = "denied";
  window.location.assign(backTo({ error: "access_denied" }));
}

function relogin() {
  logout();
  loggedIn.value = false;
  phase.value = "ready";
}

onMounted(() => {
  document.title = "连接客户端 · Tappy";
});
</script>

<template>
  <ToastHost />

  <AuthPanel v-if="!requestError && !loggedIn" @success="loggedIn = true" />

  <div v-else class="auth-screen">
    <div class="auth-shell">
      <header class="auth-hero">
        <img class="auth-logo" src="/logo.png" width="56" height="56" alt="" />
        <div class="auth-hero-copy">
          <p class="auth-kicker">Connect client</p>
          <h1 class="auth-brand">Tappy</h1>
        </div>
      </header>

      <div class="auth-card connect-card">
        <template v-if="requestError">
          <h2 class="connect-title">连接请求无效</h2>
          <p class="auth-msg is-error">{{ requestError }}</p>
          <p class="connect-hint">请回到 Tappy 客户端重新点击「登录」。</p>
        </template>

        <template v-else-if="phase === 'done'">
          <h2 class="connect-title">已授权</h2>
          <p class="connect-hint">请回到 Tappy 客户端，现在可以关闭此页面。</p>
        </template>

        <template v-else-if="phase === 'denied'">
          <h2 class="connect-title">已取消</h2>
          <p class="connect-hint">未授权客户端，可以关闭此页面。</p>
        </template>

        <template v-else>
          <h2 class="connect-title">授权 Tappy 客户端</h2>
          <p class="connect-hint">
            本机的 Tappy 客户端请求连接你的账号，授权后将自动配置 API Key，无需手动复制。
          </p>
          <div class="connect-account">
            <span>当前账号</span>
            <strong>{{ username || "已登录" }}</strong>
          </div>
          <p v-if="errorMessage" class="auth-msg is-error">{{ errorMessage }}</p>

          <button
            v-if="sessionExpired"
            type="button"
            class="auth-submit"
            @click="relogin"
          >
            重新登录
          </button>
          <template v-else>
            <button
              type="button"
              class="auth-submit"
              :disabled="phase === 'working'"
              @click="authorize"
            >
              {{ phase === "working" ? "授权中…" : "授权" }}
            </button>
            <button
              type="button"
              class="ghost-btn connect-cancel"
              :disabled="phase === 'working'"
              @click="deny"
            >
              取消
            </button>
          </template>
          <p class="connect-foot">
            不是你本人操作？直接关闭此页面即可。
            <button type="button" class="text-btn" @click="relogin">切换账号</button>
          </p>
        </template>
      </div>
    </div>

    <SiteFooter />
  </div>
</template>
