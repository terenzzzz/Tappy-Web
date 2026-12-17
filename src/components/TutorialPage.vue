<script setup>
import { computed, onMounted, onUnmounted, ref } from "vue";
import { loadReleases, releases } from "../releases.js";
import { isLoggedIn } from "../settings.js";
import SiteFooter from "./SiteFooter.vue";
import ThemeToggle from "./ThemeToggle.vue";

const loggedIn = computed(() => isLoggedIn());
const primaryHref = computed(() => (loggedIn.value ? "/dashboard" : "/login"));

const activePlatform = ref("macos");

const steps = [
  {
    id: "register",
    title: "注册账号",
    body: "在网页完成注册，保存属于你的 API Key。",
    detail:
      "注册成功后会显示一次性 API Key（以 tp_ 开头），请立刻复制保存。之后也可在仪表盘右上角账号设置里查看或重新生成。同一把 Key 可用于所有桌面客户端。"
  },
  {
    id: "clients",
    title: "安装客户端",
    body: "下载官方客户端，登录账号自动获取 API Key，也可手动填入。",
    detail:
      "在每台电脑上安装客户端后，推荐直接登录账号：浏览器授权后会自动配置 API Key，无需手动复制。也可以选择手动填入同一把 API Key，二者效果一致。"
  },
  {
    id: "dashboard",
    title: "打开仪表盘",
    body: "回到网页查看热力图、常用键和趋势变化。",
    detail:
      "可查看每日总按键、键盘热力图、最常用键、组合键和趋势。点选某个按键可看单键趋势；也可用日期切换查看历史。"
  }
];

const platforms = [
  {
    id: "macos",
    name: "macOS",
    available: true,
    get href() {
      return releases.macos.url;
    },
    actionLabel: "下载 macOS 版（.dmg）",
    steps: [
      "下载并安装官方 macOS 客户端，然后打开应用。",
      "在顶部状态栏找到 Tappy 图标，点击后在菜单中选择「配置 API Key」。",
      "推荐：点击「登录」，在浏览器中授权后会自动获取并配置 API Key。",
      "或手动：勾选「启用云同步」，填写 API Key，保存即可开始采集与同步。"
    ]
  },
  {
    id: "windows",
    name: "Windows",
    available: true,
    get href() {
      return releases.windows.url;
    },
    actionLabel: "下载 Windows 版（.exe）",
    steps: [
      "下载并安装官方 Windows 客户端，然后打开应用。",
      "在系统托盘找到 Tappy 图标，点击打开菜单。",
      "推荐：点击「登录」，在浏览器中授权后会自动获取并配置 API Key。",
      "或手动：点击「配置 API Key」，勾选「启用云同步」，填写 API Key，保存即可开始采集与同步。"
    ]
  },
  {
    id: "linux",
    name: "Linux",
    available: false,
    href: "",
    actionLabel: "",
    steps: []
  }
];

const currentPlatform = computed(
  () => platforms.find((item) => item.id === activePlatform.value) || platforms[0]
);

const tips = [
  "今天的数据会自动刷新；查看历史日期时不会轮询。",
  "登录客户端会自动获取 API Key；API Key 全平台共用，手动填入时请勿泄露或发到公开地方。",
  "重新生成 Key 后，旧 Key 会立刻失效，所有客户端都需换成新 Key。"
];

const faqs = [
  {
    q: "注册时没保存 API Key，还能找回吗？",
    a: "可以。登录后点击右上角账号，打开设置即可再次查看当前 API Key；如有需要也可重新生成。"
  },
  {
    q: "重新生成 API Key 后会发生什么？",
    a: "旧 Key 会立刻失效。所有已配置旧 Key 的客户端都需要改成新 Key，否则无法继续同步。"
  },
  {
    q: "仪表盘没有数据，是哪里出了问题？",
    a: "先确认桌面客户端已登录账号或填入正确的 API Key，并且本机有按键活动。官方客户端的服务器地址已内置。"
  },
  {
    q: "Linux 客户端什么时候能用？",
    a: "目前已支持 macOS 与 Windows。Linux 版本开发中；上线后仍使用同一账号与 API Key，无需重新注册。"
  },
  {
    q: "可以在多台电脑上同时使用吗？",
    a: "可以。每台设备登录同一账号（或手动填入同一把 API Key）即可；各设备数据会同步到同一账号，在网页仪表盘统一查看。"
  }
];

const navScrolled = ref(false);

function updateNavScrolled() {
  navScrolled.value = window.scrollY > 12;
}

onMounted(() => {
  void loadReleases();
  document.title = "使用教程 · Tappy";
  updateNavScrolled();
  window.addEventListener("scroll", updateNavScrolled, { passive: true });
});

onUnmounted(() => {
  window.removeEventListener("scroll", updateNavScrolled);
  document.title = "Tappy";
});
</script>

<template>
  <div class="app guide-page">
    <header class="topbar-shell" :class="{ 'is-scrolled': navScrolled }">
      <div class="topbar">
        <div class="topbar-brand">
          <a class="brand-row brand-link" href="/">
            <img class="brand-logo" src="/logo.png" width="28" height="28" alt="" />
            <h1 class="brand">Tappy</h1>
          </a>
        </div>
        <div class="topbar-actions">
          <ThemeToggle />
          <a class="ghost-btn" :href="primaryHref">{{ loggedIn ? "仪表盘" : "登录" }}</a>
        </div>
      </div>
    </header>

    <div class="app-main">
      <section class="guide-hero">
        <p class="status-eyebrow">使用教程</p>
        <h2 class="guide-title">三步开始</h2>
      </section>

      <ol class="guide-steps">
        <li v-for="(step, index) in steps" :key="step.id" class="guide-step">
          <div class="guide-step-index" aria-hidden="true">{{ index + 1 }}</div>
          <div class="guide-step-body">
            <h3>{{ step.title }}</h3>
            <p>{{ step.body }}</p>
            <p v-if="step.detail" class="guide-step-detail">{{ step.detail }}</p>

            <div v-if="step.id === 'clients'" class="guide-platform">
              <div class="segmented guide-platform-tabs" role="tablist" aria-label="选择平台">
                <button
                  v-for="platform in platforms"
                  :key="platform.id"
                  type="button"
                  role="tab"
                  :aria-selected="activePlatform === platform.id"
                  :aria-pressed="activePlatform === platform.id"
                  @click="activePlatform = platform.id"
                >
                  {{ platform.name }}
                </button>
              </div>

              <div class="guide-platform-panel" role="tabpanel">
                <template v-if="currentPlatform.available">
                  <ol class="guide-platform-steps">
                    <li v-for="(item, itemIndex) in currentPlatform.steps" :key="itemIndex">
                      {{ item }}
                    </li>
                  </ol>
                  <a
                    v-if="currentPlatform.href"
                    class="guide-client-link"
                    :href="currentPlatform.href"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {{ currentPlatform.actionLabel }}
                  </a>
                </template>
                <p v-else class="guide-platform-soon">即将推出</p>
              </div>
            </div>
          </div>
        </li>
      </ol>

      <section class="guide-tips">
        <h3>小提示</h3>
        <ul>
          <li v-for="tip in tips" :key="tip">{{ tip }}</li>
        </ul>
      </section>

      <section class="guide-faq" aria-labelledby="guide-faq-title">
        <h3 id="guide-faq-title">常见问题</h3>
        <div class="guide-faq-list">
          <details v-for="item in faqs" :key="item.q" class="guide-faq-item">
            <summary>{{ item.q }}</summary>
            <p>{{ item.a }}</p>
          </details>
        </div>
      </section>

      <SiteFooter />
    </div>
  </div>
</template>
