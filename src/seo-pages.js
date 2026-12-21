export const SITE_URL = "https://tappy.terenzzzz.cn";
export const SITE_NAME = "Tappy";
export const GITHUB_URL = "https://github.com/terenzzzz/Tappy";
export const DEFAULT_OG_IMAGE = "/og.jpg";

export const HOME_TITLE = "Tappy — 键盘热力图与键鼠习惯分析";
export const HOME_DESCRIPTION =
  "Tappy 记录键盘按键与鼠标操作，提供键盘热力图、常用键、组合键和鼠标点击统计。支持 macOS / Windows 多设备同步，网页查看趋势并导出报告。";

/** @typedef {{ title: string, description: string, canonicalPath: string, robots: string, ogType?: string, schema?: string }} SeoPage */

/** @type {Record<string, SeoPage>} */
export const SEO_PAGES = {
  "/": {
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    canonicalPath: "/",
    robots: "index,follow",
    ogType: "website",
    schema: "home"
  },
  "/product": {
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    canonicalPath: "/",
    robots: "index,follow",
    ogType: "website",
    schema: "home"
  },
  "/guide": {
    title: "使用教程 — 安装 Tappy 客户端并查看仪表盘",
    description:
      "Tappy 使用教程：注册账号、安装 macOS / Windows 客户端、登录或填入 API Key，然后在网页查看键盘热力图、鼠标统计与多设备数据。",
    canonicalPath: "/guide",
    robots: "index,follow",
    ogType: "article",
    schema: "guide"
  },
  "/status": {
    title: "系统状态 · Tappy",
    description: "查看 Tappy 网站、API、数据库与登录会话的实时健康状态。",
    canonicalPath: "/status",
    robots: "index,follow",
    ogType: "website",
    schema: "status"
  },
  "/login": {
    title: "登录 · Tappy",
    description: "登录 Tappy 账号，查看键盘与鼠标使用数据。",
    canonicalPath: "/login",
    robots: "noindex,nofollow",
    schema: "none"
  },
  "/dashboard": {
    title: "仪表盘 · Tappy",
    description: "Tappy 仪表盘：按日期和设备查看键盘热力图、常用键、鼠标统计与趋势。",
    canonicalPath: "/dashboard",
    robots: "noindex,nofollow",
    schema: "none"
  },
  "/leaderboard": {
    title: "排行榜 · Tappy",
    description: "Tappy 排行榜：自愿加入后比较今天或近 7 天的按键与点击次数。",
    canonicalPath: "/leaderboard",
    robots: "noindex,nofollow",
    schema: "none"
  },
  "/connect": {
    title: "连接客户端 · Tappy",
    description: "在浏览器中授权 Tappy 桌面客户端并完成登录。",
    canonicalPath: "/connect",
    robots: "noindex,nofollow",
    schema: "none"
  }
};

export const GUIDE_FAQS = [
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

export function normalizePath(pathname) {
  const path = String(pathname || "/").replace(/\/+$/, "") || "/";
  return path;
}

export function getSeoPage(pathname) {
  return SEO_PAGES[normalizePath(pathname)] || SEO_PAGES["/"];
}

export function absoluteUrl(path) {
  if (!path) return SITE_URL + "/";
  if (/^https?:\/\//.test(path)) return path;
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export function buildJsonLd(page) {
  if (!page || page.schema === "none") return null;

  const url = absoluteUrl(page.canonicalPath);
  const image = absoluteUrl(DEFAULT_OG_IMAGE);
  const graph = [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      inLanguage: "zh-CN",
      description: HOME_DESCRIPTION,
      publisher: { "@id": `${SITE_URL}/#organization` }
    },
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      logo: absoluteUrl("/logo-512.png"),
      sameAs: [GITHUB_URL]
    }
  ];

  if (page.schema === "home") {
    graph.push({
      "@type": "SoftwareApplication",
      "@id": `${SITE_URL}/#app`,
      name: SITE_NAME,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "macOS, Windows",
      url: `${SITE_URL}/`,
      image,
      description: HOME_DESCRIPTION,
      downloadUrl: `${GITHUB_URL}/releases`,
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "CNY"
      }
    });
  }

  graph.push({
    "@type": page.schema === "guide" ? "TechArticle" : "WebPage",
    "@id": `${url}#webpage`,
    url,
    name: page.title,
    description: page.description,
    inLanguage: "zh-CN",
    isPartOf: { "@id": `${SITE_URL}/#website` },
    primaryImageOfPage: image
  });

  if (page.schema === "guide") {
    graph.push({
      "@type": "FAQPage",
      "@id": `${SITE_URL}/guide#faq`,
      url: `${SITE_URL}/guide`,
      mainEntity: GUIDE_FAQS.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.a
        }
      }))
    });
  }

  return {
    "@context": "https://schema.org",
    "@graph": graph
  };
}

export const HOME_NOSCRIPT_HTML = `
    <main class="seo-fallback">
      <h1>Tappy — 键盘热力图与键鼠习惯分析</h1>
      <p>Tappy 在 macOS 与 Windows 上静默采集键盘按键和鼠标操作，并在网页仪表盘统一查看键盘热力图、常用键、组合键、鼠标点击、移动距离与每日趋势。同一账号可同步多台设备，也可按日期或设备筛选，并导出带水印的报告图片。</p>
      <h2>主要功能</h2>
      <ul>
        <li>键盘热力图：按使用次数为每个按键着色</li>
        <li>最常用按键与组合键统计</li>
        <li>鼠标热力图、点击、滚轮、侧键与移动距离</li>
        <li>多设备同步，按日期或设备过滤</li>
        <li>导出报告与自愿参与的排行榜</li>
      </ul>
      <p><a href="/guide">使用教程</a> · <a href="/status">系统状态</a> · <a href="${GITHUB_URL}">GitHub</a></p>
    </main>`.trim();

export const GUIDE_NOSCRIPT_HTML = `
    <main class="seo-fallback">
      <h1>Tappy 使用教程</h1>
      <p>三步开始：注册账号、安装 macOS 或 Windows 客户端、打开网页仪表盘查看键盘热力图与鼠标统计。</p>
      <ol>
        <li>在网页完成注册，保存 API Key。</li>
        <li>安装官方客户端，登录账号自动获取 API Key，也可手动填入。</li>
        <li>回到网页查看合计数据，或按设备筛选热力图与趋势。</li>
      </ol>
      <p><a href="/">返回 Tappy 首页</a></p>
    </main>`.trim();

export const STATUS_NOSCRIPT_HTML = `
    <main class="seo-fallback">
      <h1>Tappy 系统状态</h1>
      <p>查看 Tappy API、数据库与登录会话是否正常。页面每 30 秒自动刷新。</p>
      <p><a href="/">返回 Tappy 首页</a></p>
    </main>`.trim();
