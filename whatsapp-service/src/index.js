import { mkdirSync, appendFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "./config.js";
import { createServer } from "./server.js";
import { WhatsApp } from "./whatsapp.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
mkdirSync(join(root, "logs"), { recursive: true });

const write = (level, msg) => {
  const line = `[${new Date().toISOString()}] ${level} ${msg instanceof Error ? msg.stack : msg}`;
  console.log(line);
  try {
    appendFileSync(join(root, "logs", `${new Date().toISOString().slice(0, 10)}.log`), line + "\n");
  } catch {
    /* log em disco é opcional */
  }
};
const log = { info: (m) => write("INFO ", m), warn: (m) => write("WARN ", m), error: (m) => write("ERROR", m) };

const cfg = loadConfig(root);
const wa = new WhatsApp({ dataDir: root, browserPath: cfg.browserPath, log });
const server = createServer(cfg, wa, log);

server.on("error", (err) => {
  log.error(err.code === "EADDRINUSE" ? `A porta ${cfg.port} já está em uso (o serviço já está aberto?).` : err);
  process.exit(1);
});

server.listen(cfg.port, "127.0.0.1", () => {
  log.info(`Serviço de WhatsApp em http://localhost:${cfg.port} (abra no navegador para ver o QR e a chave)`);
  wa.start();
});

const shutdown = async () => {
  log.info("Encerrando…");
  server.close();
  await wa.stop();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
process.on("unhandledRejection", (err) => log.error(err));
