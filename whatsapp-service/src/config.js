import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const DEFAULT_PORT = 3210;

const DEFAULT_ORIGINS = [
  "https://burgueria.shop",
  "https://www.burgueria.shop",
  "http://localhost:8080",
];

const BROWSERS = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
];

/**
 * Lê config.json (cria na primeira execução com uma chave nova).
 * Campos: port, token, allowedOrigins, browserPath.
 */
export function loadConfig(dir) {
  const file = join(dir, "config.json");
  let saved = {};
  if (existsSync(file)) saved = JSON.parse(readFileSync(file, "utf8"));

  const cfg = {
    port: Number(saved.port) || DEFAULT_PORT,
    token: typeof saved.token === "string" && saved.token.length >= 24 ? saved.token : randomBytes(24).toString("base64url"),
    allowedOrigins: Array.isArray(saved.allowedOrigins) && saved.allowedOrigins.length ? saved.allowedOrigins : DEFAULT_ORIGINS,
    browserPath: saved.browserPath || BROWSERS.find((p) => existsSync(p)) || null,
  };

  if (JSON.stringify(saved) !== JSON.stringify(cfg)) {
    writeFileSync(file, JSON.stringify(cfg, null, 2) + "\n");
  }
  return cfg;
}
