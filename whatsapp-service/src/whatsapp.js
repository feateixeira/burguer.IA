import { join } from "node:path";
import QRCode from "qrcode";
import wweb from "whatsapp-web.js";
import { SendError } from "./errors.js";
import { normalizeBrPhone } from "./phone.js";

const { Client, LocalAuth } = wweb;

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

  constructor({ dataDir, browserPath, log = console }) {
    this.dataDir = dataDir;
    this.browserPath = browserPath;
    this.log = log;
  }

  start() {
    clearTimeout(this.restartTimer);
    this.state = "starting";
    this.qr = null;
    this.account = null;

    const client = new Client({
      authStrategy: new LocalAuth({ dataPath: join(this.dataDir, ".wwebjs_auth") }),
      puppeteer: {
        headless: true,
        executablePath: this.browserPath || undefined,
        args: ["--no-sandbox", "--disable-gpu", "--no-first-run"],
      },
    });
    this.client = client;

    client.on("qr", async (qr) => {
      this.state = "qr";
      this.qr = await QRCode.toDataURL(qr, { margin: 1, width: 320 });
      this.log.info("QR Code gerado: escaneie na tela WhatsApp do sistema");
    });

    client.on("ready", () => {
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
    clearTimeout(this.restartTimer);
    await this.client?.destroy().catch(() => {});
  }
}
