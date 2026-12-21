import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_OG_IMAGE,
  GUIDE_NOSCRIPT_HTML,
  HOME_NOSCRIPT_HTML,
  SEO_PAGES,
  SITE_NAME,
  STATUS_NOSCRIPT_HTML,
  absoluteUrl,
  buildJsonLd
} from "../src/seo-pages.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(here, "../dist");
const shellPath = path.join(dist, "_spa.html");

const ROUTE_FILES = {
  "/guide": "guide.html",
  "/status": "status.html",
  "/login": "login.html",
  "/dashboard": "dashboard.html",
  "/leaderboard": "leaderboard.html",
  "/connect": "connect.html"
};

const NOSCRIPT = {
  "/": HOME_NOSCRIPT_HTML,
  "/guide": GUIDE_NOSCRIPT_HTML,
  "/status": STATUS_NOSCRIPT_HTML
};

const DASHBOARD_SHELL_HTML = `
      <div class="app">
        <header class="topbar-shell">
          <div class="topbar">
            <div class="topbar-brand">
              <a class="brand-row brand-link" href="/">
                <img class="brand-logo" src="/logo.png" width="28" height="28" alt="Tappy" />
                <span class="brand">Tappy</span>
              </a>
            </div>
          </div>
        </header>
        <div class="app-main">
          <div class="dash-skel" role="status" aria-label="正在加载仪表盘">
            <div class="hero-stat">
              <span class="skel skel-label"></span>
              <span class="skel skel-hero"></span>
            </div>
            <section class="section">
              <div class="section-header">
                <div class="section-heading">
                  <span class="skel skel-eyebrow"></span>
                  <span class="skel skel-title"></span>
                </div>
              </div>
              <span class="skel skel-board"></span>
            </section>
          </div>
        </div>
      </div>`.trim();

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function upsertTag(html, pattern, replacement) {
  if (pattern.test(html)) return html.replace(pattern, replacement);
  return html.replace("</head>", `    ${replacement}\n  </head>`);
}

function applySeo(html, routePath) {
  const page = SEO_PAGES[routePath];
  const canonical = absoluteUrl(page.canonicalPath);
  const image = absoluteUrl(DEFAULT_OG_IMAGE);
  const title = escapeHtml(page.title);
  const description = escapeHtml(page.description);
  const robots = escapeHtml(page.robots);
  const ogType = escapeHtml(page.ogType || "website");
  const schema = buildJsonLd(page);

  let next = html;
  next = next.replace(/<html lang="[^"]*"/, '<html lang="zh-CN"');
  next = next.replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`);
  next = upsertTag(
    next,
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${description}" />`
  );
  next = upsertTag(
    next,
    /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/,
    `<meta name="robots" content="${robots}" />`
  );
  next = upsertTag(
    next,
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/,
    `<link rel="canonical" href="${canonical}" />`
  );
  next = upsertTag(
    next,
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:type" content="${ogType}" />`
  );
  next = upsertTag(
    next,
    /<meta\s+property="og:site_name"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:site_name" content="${SITE_NAME}" />`
  );
  next = upsertTag(
    next,
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:title" content="${title}" />`
  );
  next = upsertTag(
    next,
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:description" content="${description}" />`
  );
  next = upsertTag(
    next,
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:url" content="${canonical}" />`
  );
  next = upsertTag(
    next,
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:image" content="${image}" />`
  );
  next = upsertTag(
    next,
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:title" content="${title}" />`
  );
  next = upsertTag(
    next,
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:description" content="${description}" />`
  );
  next = upsertTag(
    next,
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:image" content="${image}" />`
  );

  const schemaTag = schema
    ? `<script type="application/ld+json" data-seo-schema="true">${JSON.stringify(schema)}</script>`
    : "";
  if (/<script type="application\/ld\+json" data-seo-schema="true">[\s\S]*?<\/script>/.test(next)) {
    next = next.replace(
      /<script type="application\/ld\+json" data-seo-schema="true">[\s\S]*?<\/script>/,
      schemaTag
    );
  } else if (schemaTag) {
    next = next.replace("</head>", `    ${schemaTag}\n  </head>`);
  }

  const fallback = NOSCRIPT[routePath];
  if (/<div id="app">[\s\S]*?<\/div>\s*(?:<noscript|<\/body>)/.test(next)) {
    const inner =
      routePath === "/dashboard"
        ? `\n      ${DASHBOARD_SHELL_HTML}\n    `
        : fallback
          ? `\n      ${fallback}\n    `
          : `\n      <main class="seo-fallback"><h1>${title}</h1><p>${description}</p></main>\n    `;
    next = next.replace(
      /<div id="app">[\s\S]*?<\/div>(?=\s*(?:<noscript|<\/body>))/,
      `<div id="app">${inner}</div>`
    );
  }

  return next;
}

const shell = await readFile(shellPath, "utf8");
await mkdir(dist, { recursive: true });

await writeFile(path.join(dist, "index.html"), applySeo(shell, "/"));

for (const [routePath, fileName] of Object.entries(ROUTE_FILES)) {
  await writeFile(path.join(dist, fileName), applySeo(shell, routePath));
}

console.log("emitted SEO HTML for", ["/", ...Object.keys(ROUTE_FILES)].join(", "));
