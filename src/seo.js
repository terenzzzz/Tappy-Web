import {
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  absoluteUrl,
  buildJsonLd,
  getSeoPage
} from "./seo-pages.js";

function upsertMeta(selector, attrs) {
  let tag = document.head.querySelector(selector);
  if (!tag) {
    tag = document.createElement("meta");
    document.head.appendChild(tag);
  }
  Object.entries(attrs).forEach(([key, value]) => {
    tag.setAttribute(key, value);
  });
}

function upsertLink(selector, attrs) {
  let tag = document.head.querySelector(selector);
  if (!tag) {
    tag = document.createElement("link");
    document.head.appendChild(tag);
  }
  Object.entries(attrs).forEach(([key, value]) => {
    tag.setAttribute(key, value);
  });
}

function upsertJsonLd(schema) {
  const existing = document.head.querySelector("script[data-seo-schema]");
  if (!schema) {
    existing?.remove();
    return;
  }
  let tag = existing;
  if (!tag) {
    tag = document.createElement("script");
    tag.type = "application/ld+json";
    tag.setAttribute("data-seo-schema", "true");
    document.head.appendChild(tag);
  }
  tag.textContent = JSON.stringify(schema);
}

export function applyPageSeo(pathname = window.location.pathname) {
  const page = getSeoPage(pathname);
  const canonicalUrl = absoluteUrl(page.canonicalPath);
  const image = absoluteUrl(DEFAULT_OG_IMAGE);
  const ogType = page.ogType || "website";

  document.title = page.title;
  document.documentElement.lang = "zh-CN";

  upsertMeta('meta[name="description"]', { name: "description", content: page.description });
  upsertMeta('meta[name="robots"]', { name: "robots", content: page.robots });
  upsertMeta('meta[property="og:type"]', { property: "og:type", content: ogType });
  upsertMeta('meta[property="og:site_name"]', { property: "og:site_name", content: SITE_NAME });
  upsertMeta('meta[property="og:locale"]', { property: "og:locale", content: "zh_CN" });
  upsertMeta('meta[property="og:title"]', { property: "og:title", content: page.title });
  upsertMeta('meta[property="og:description"]', {
    property: "og:description",
    content: page.description
  });
  upsertMeta('meta[property="og:url"]', { property: "og:url", content: canonicalUrl });
  upsertMeta('meta[property="og:image"]', { property: "og:image", content: image });
  upsertMeta('meta[name="twitter:card"]', { name: "twitter:card", content: "summary_large_image" });
  upsertMeta('meta[name="twitter:title"]', { name: "twitter:title", content: page.title });
  upsertMeta('meta[name="twitter:description"]', {
    name: "twitter:description",
    content: page.description
  });
  upsertMeta('meta[name="twitter:image"]', { name: "twitter:image", content: image });
  upsertLink('link[rel="canonical"]', { rel: "canonical", href: canonicalUrl });
  upsertJsonLd(buildJsonLd(page));
}
