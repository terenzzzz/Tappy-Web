import { spawn } from "node:child_process";
import { copyFile, unlink } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const dist = path.join(root, "dist");
const previewPort = process.env.PREVIEW_PORT || "4173";

function run(command, args, extraEnv = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: root,
      stdio: "inherit",
      env: { ...process.env, ...extraEnv }
    });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${args.join(" ")} exited with ${code}`));
    });
  });
}

async function waitForPreview(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // preview is still starting
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`preview server did not start: ${url}`);
}

await run("npx", ["vite", "build"]);
await copyFile(path.join(dist, "index.html"), path.join(dist, "_spa.html"));
await run("node", ["scripts/emit-seo-html.mjs"]);

const preview = spawn(
  "npx",
  ["vite", "preview", "--host", "127.0.0.1", "--port", previewPort, "--strictPort"],
  { cwd: root, stdio: "inherit", detached: true }
);

let previewExited = false;
preview.on("exit", () => {
  previewExited = true;
});

try {
  await waitForPreview(`http://127.0.0.1:${previewPort}/`);
  if (previewExited) {
    throw new Error(`preview server exited before prerender on port ${previewPort}`);
  }
  await run("node", ["scripts/prerender.mjs"], {
    BASE_URL: `http://127.0.0.1:${previewPort}`
  });
} catch (error) {
  console.warn("prerender skipped:", error instanceof Error ? error.message : error);
} finally {
  try {
    process.kill(-preview.pid, "SIGTERM");
  } catch {
    preview.kill("SIGTERM");
  }
  await unlink(path.join(dist, "_spa.html")).catch(() => {});
}
