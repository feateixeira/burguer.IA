import { join } from "node:path";
import QRCode from "qrcode";
import wweb from "whatsapp-web.js";
import { closeStuckBrowsers } from "./browser.js";
import { SendError } from "./errors.js";
import { normalizeBrPhone } from "./phone.js";

const { Client, LocalAuth } = wweb;

const QR_POLL_MS = 1_500;
const QR_FALLBACK_MS = 15_000;

/**
 * QR que a página do WhatsApp está mostrando. É o único que o celular aceita:
 * o que a whatsapp-web.js monta no evento "qr" ficou no formato antigo
 * (https://github.com/wwebjs/whatsapp-web.js/issues/202000).
 */
function readPaintedQr() {
  const holder = document.querySelector("[data-ref]");
  return holder?.querySelector("canvas") ? holder.getAttribute("data-ref") : null;
}

/**
 * Uma sessão de WhatsApp (um número por PC).
 * state: starting | qr | ready | disconnected | error
 */
export class WhatsApp {
  state = "starting";
  qr = null; // data URL da imagem
  account = null; // { number, name }
  lastError = null;
  client = null;
  restartTimer = null;
  qrTimer = null;
  stopped = false;

  constructor({ dataDir, browserPath, log = console }) {
    this.dataDir = dataDir;
    this.browserPath = browserPath;
    this.log = log;
  }

  async start() {
    clearTimeout(this.restartTimer);
    this.stopQr();
    this.state = "starting";
    this.qr = null;
    this.account = null;

    const dataPath = join(this.dataDir, ".wwebjs_auth");
    const closed = await closeStuckBrowsers(join(dataPath, "session"));
    if (closed) this.log.warn(`Fechei um navegador que tinha ficado preso (${closed} processos)`);
    if (this.stopped) return;

    const client = new Client({
      authStrategy: new LocalAuth({ dataPath }),
      puppeteer: {
        headless: true,
        executablePath: this.browserPath || undefined,
        args: ["--no-sandbox", "--disable-gpu", "--no-first-run", "--do-not-de-elevate"],
      },
    });
    this.client = client;

    client.on("qr", (libQr) => this.watchQr(client, libQr));

    client.on("authenticated", () => {
      this.stopQr();
      this.state = "starting";
      this.log.info("QR Code aceito pelo celular, abrindo as conversas");
    });

    client.on("ready", () => {
      this.stopQr();
      this.state = "ready";
      this.qr = null;
      this.lastError = null;
      const info = client.info;
      this.account = { number: info?.wid?.user ?? null, name: info?.pushname ?? null };
      this.log.info(`Conectado como ${this.account.name ?? ""} (${this.account.number ?? "?"})`);
    });

    client.on("auth_failure", (msg) => {
      this.lastError = `Falha na autenticação: ${msg}`;
      this.log.error(this.lastError);
    });

    client.on("disconnected", (reason) => {
      this.log.warn(`Desconectado: ${reason}`);
      this.stopQr();
      this.state = "disconnected";
      this.account = null;
      this.restart(5_000);
    });

    client.initialize().catch((err) => {
      this.state = "error";
      this.lastError = err?.message || String(err);
      this.log.error(`Erro ao iniciar o WhatsApp: ${this.lastError}`);
      this.restart(30_000);
    });
  }

  /** Mantém this.qr igual ao QR da página (o WhatsApp troca o código a cada ~20 s). */
  watchQr(client, libQr) {
    this.lastLibQr = libQr;
    if (this.qrTimer) return;
    const startedAt = Date.now();
    let shown = null;
    const tick = async () => {
      const painted = await client.pupPage?.evaluate(readPaintedQr).catch(() => null);
      if (this.qrTimer !== timer) return; // conectou ou reiniciou enquanto lia
      const code = painted || (Date.now() - startedAt > QR_FALLBACK_MS && !shown?.startsWith("http") ? this.lastLibQr : shown);
      if (!code || code === shown) return;
      const image = await QRCode.toDataURL(code, { margin: 1, width: 320 });
      if (this.qrTimer !== timer) return;
      if (!shown) this.log.info("QR Code gerado: escaneie na tela WhatsApp do sistema");
      if (!painted) this.log.warn("QR Code da página não encontrado; usando o da biblioteca");
      shown = code;
      this.qr = image;
      this.state = "qr";
    };
    const timer = setInterval(tick, QR_POLL_MS);
    this.qrTimer = timer;
    tick();
  }

  stopQr() {
    clearInterval(this.qrTimer);
    this.qrTimer = null;
    this.qr = null;
  }

  restart(delayMs) {
    clearTimeout(this.restartTimer);
    this.restartTimer = setTimeout(async () => {
      await this.client?.destroy().catch(() => {});
      this.start();
    }, delayMs);
  }

  status() {
    return { state: this.state, qr: this.qr, account: this.account, error: this.lastError };
  }

  async send(phone, text) {
    if (this.state !== "ready") throw new SendError("not_ready", "WhatsApp não está conectado.");
    const digits = normalizeBrPhone(phone);
    if (!digits) throw new SendError("invalid_phone", "Telefone inválido.");
    const body = String(text ?? "").trim();
    if (!body) throw new SendError("empty_message", "Mensagem vazia.");

    // getNumberId resolve o 9º dígito e confirma que o número tem WhatsApp
    const id = await this.client.getNumberId(digits);
    if (!id) throw new SendError("not_on_whatsapp", "Esse número não tem WhatsApp.");
    const msg = await this.client.sendMessage(id._serialized, body);
    return { id: msg?.id?._serialized ?? null, to: id.user };
  }

  async logout() {
    try {
      await this.client?.logout();
    } finally {
      this.restart(1_000);
    }
  }

  async stop() {
    this.stopped = true;
    clearTimeout(this.restartTimer);
    this.stopQr();
    await this.client?.destroy().catch(() => {});
  }
}
