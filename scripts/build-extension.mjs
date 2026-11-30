/**
 * Bundles the Chrome extension's service worker (chrome-extension/src/background.js) with the
 * Firebase JS SDK into chrome-extension/dist/background.js, which the manifest loads.
 *
 * Firebase web config comes from .env.local (the same NEXT_PUBLIC_FIREBASE_* values as the web app).
 * The App Check debug token comes only from .env.development.local, so a build with it is a local
 * build: chrome-extension/dist/ is git-ignored and must not be published.
 * With no config at all, the extension runs Gemini Nano on device only.
 *
 *   npm run build:extension
 */
import { build } from "esbuild";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function readEnv(file) {
  const path = join(root, file);
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

const env = { ...readEnv(".env.local"), ...readEnv(".env.development.local"), ...process.env };
const config = {
  apiKey: env.NEXT_PUBLIC_FIREBASE_API_KEY || "",
  authDomain: env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "",
  projectId: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "",
  appId: env.NEXT_PUBLIC_FIREBASE_APP_ID || "",
  appCheckDebugToken: env.NEXT_PUBLIC_APPCHECK_DEBUG_TOKEN || "",
  cloudModel: env.TORQRA_EXTENSION_CLOUD_MODEL || "gemini-3-flash-preview",
};

await build({
  entryPoints: [join(root, "chrome-extension/src/background.js")],
  outfile: join(root, "chrome-extension/dist/background.js"),
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "chrome138",
  minify: true,
  legalComments: "external",
  define: { __TORQRA_FIREBASE__: JSON.stringify(config) },
  logLevel: "warning",
});

const cloud = config.apiKey && config.projectId && config.appId;
console.log(
  `Built chrome-extension/dist/background.js: ${cloud ? `Firebase project ${config.projectId}` : "no Firebase project (on-device only)"}` +
    `${cloud ? (config.appCheckDebugToken ? ", App Check debug token included (local build: do not publish)" : ", no App Check debug token (cloud calls will be refused)") : ""}.`
);
