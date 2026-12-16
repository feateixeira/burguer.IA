import http from "node:http";
import { timingSafeEqual } from "node:crypto";
import { SendError } from "./errors.js";

export const VERSION = "2.0.2";
const MAX_BODY = 16 * 1024;
const SEND_LIMIT_PER_MIN = 30;

/**
 * Servidor HTTP local.
 * Segurança:
 *  - só responde por localhost (bloqueia DNS rebinding pelo Host);
 *  - chamadas do navegador só de origens liberadas (config.allowedOrigins);
 *  - toda rota com efeito exige "Authorization: Bearer <token>".
 */
export function createServer(cfg, wa, log = console) {
  const allowed = new Set(cfg.allowedOrigins.map((o) => o.replace(/\/$/, "").toLowerCase()));
  const tokenBuf = Buffer.from(cfg.token);
  const sends = [];

  const okHost = (host = "") => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host);
  const okToken = (req) => {
    const m = /^Bearer\s+(.+)$/i.exec(req.headers.authorization || "");
    if (!m) return false;
    const got = Buffer.from(m[1].trim());
    return got.length === tokenBuf.length && timingSafeEqual(got, tokenBuf);
  };

  const json = (res, status, body) => {
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    res.end(JSON.stringify(body));
  };

  const readJson = (req) =>
    new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      req.on("data", (c) => {
        size += c.length;
        if (size > MAX_BODY) {
          reject(Object.assign(new Error("too_large"), { status: 413 }));
          req.destroy();
        } else chunks.push(c);
      });
      req.on("end", () => {
        try {
          resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {});
        } catch {
          reject(Object.assign(new Error("invalid_json"), { status: 400 }));
        }
      });
      req.on("error", reject);
    });

  const handler = async (req, res) => {
    if (!okHost(req.headers.host)) return json(res, 403, { ok: false, error: "host_not_allowed" });

    const origin = (req.headers.origin || "").replace(/\/$/, "").toLowerCase();
    if (origin) {
      if (!allowed.has(origin)) return json(res, 403, { ok: false, error: "origin_not_allowed" });
      res.setHeader("Access-Control-Allow-Origin", req.headers.origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.setHeader("Access-Control-Max-Age", "600");
      // Chrome: site público chamando localhost (Private Network Access)
      if (req.headers["access-control-request-private-network"]) {
        res.setHeader("Access-Control-Allow-Private-Network", "true");
      }
    }

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      return res.end();
    }

    const url = new URL(req.url, "http://localhost");
    const route = `${req.method} ${url.pathname}`;

    if (route === "GET /health") return json(res, 200, { ok: true, app: "burguer-ia-whatsapp", version: VERSION });

    // Página local (só pelo navegador do próprio PC, sem Origin de outro site)
    if (route === "GET /" && !origin) {
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Frame-Options": "DENY",
        "Content-Security-Policy": "default-src 'none'; img-src data:; style-src 'unsafe-inline'",
      });
      return res.end(localPage(cfg, wa.status()));
    }

    if (!okToken(req)) return json(res, 401, { ok: false, error: "unauthorized" });

    try {
      if (route === "GET /status") return json(res, 200, { ok: true, ...wa.status() });

      if (route === "POST /send") {
        const now = Date.now();
        while (sends.length && now - sends[0] > 60_000) sends.shift();
        if (sends.length >= SEND_LIMIT_PER_MIN) return json(res, 429, { ok: false, error: "rate_limited" });
        const { phone, text } = await readJson(req);
        sends.push(now);
        const result = await wa.send(phone, text);
        log.info(`Mensagem enviada para ${result.to}`);
        return json(res, 200, { ok: true, ...result });
      }

      if (route === "POST /logout") {
        await wa.logout();
        return json(res, 200, { ok: true });
      }

      return json(res, 404, { ok: false, error: "not_found" });
    } catch (err) {
      if (err instanceof SendError) {
        const status = err.code === "not_ready" ? 503 : 422;
        return json(res, status, { ok: false, error: err.code, message: err.message });
      }
      log.error(`Erro em ${route}: ${err?.message || err}`);
      return json(res, err?.status || 500, { ok: false, error: err?.status ? err.message : "failed" });
    }
  };

  return http.createServer((req, res) => {
    handler(req, res).catch((err) => {
      log.error(err);
      if (!res.headersSent) json(res, 500, { ok: false, error: "failed" });
    });
  });
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function localPage(cfg, st) {
  const label = { starting: "Iniciando…", qr: "Aguardando leitura do QR Code", ready: "Conectado", disconnected: "Desconectado", error: "Erro" }[st.state] || st.state;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta http-equiv="refresh" content="5">
<title>WhatsApp · Burguer.IA</title>
<style>body{font-family:system-ui,sans-serif;max-width:560px;margin:40px auto;padding:0 16px;color:#222}
code{background:#f2f2f2;padding:8px 10px;border-radius:6px;display:block;word-break:break-all;font-size:15px}
.st{font-weight:600}.muted{color:#666;font-size:14px}</style></head><body>
<h1>WhatsApp do Burguer.IA</h1>
<p>Status: <span class="st">${esc(label)}</span>${st.account ? ` — ${esc(st.account.name)} (${esc(st.account.number)})` : ""}</p>
${st.qr ? `<p>Escaneie no celular: WhatsApp → Aparelhos conectados → Conectar aparelho.</p><img src="${st.qr}" width="320" height="320" alt="QR Code">` : ""}
${st.error ? `<p class="muted">${esc(st.error)}</p>` : ""}
<h2>Chave de acesso</h2>
<p>No Burguer.IA, abra <b>WhatsApp</b> e cole esta chave:</p>
<code>${esc(cfg.token)}</code>
<p class="muted">Endereço do serviço: http://localhost:${cfg.port}. Esta página só abre neste computador.</p>
</body></html>`;
}
