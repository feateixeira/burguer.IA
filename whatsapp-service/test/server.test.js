import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createServer } from "../src/server.js";
import { SendError } from "../src/errors.js";
import { normalizeBrPhone } from "../src/phone.js";

const TOKEN = "t".repeat(32);
const sent = [];
const fakeWa = {
  status: () => ({ state: "ready", qr: null, account: { number: "556199990000", name: "Loja" }, error: null }),
  async send(phone, text) {
    if (phone === "000") throw new SendError("not_on_whatsapp", "Esse número não tem WhatsApp.");
    sent.push({ phone, text });
    return { id: "x1", to: phone };
  },
  async logout() {},
};
const silent = { info() {}, warn() {}, error() {} };
let server, port;

before(async () => {
  server = createServer({ port: 0, token: TOKEN, allowedOrigins: ["https://www.burgerbot.site"] }, fakeWa, silent);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  port = server.address().port;
});
after(() => server.close());

function call(method, path, { headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, method, path, headers: { host: `localhost:${port}`, ...headers } }, (res) => {
      let data = "";
      res.on("data", (c) => (data += c));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: data ? (res.headers["content-type"]?.includes("json") ? JSON.parse(data) : data) : null }));
    });
    req.on("error", reject);
    if (body !== undefined) req.write(JSON.stringify(body));
    req.end();
  });
}
const auth = { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" };

test("health é público", async () => {
  const r = await call("GET", "/health");
  assert.equal(r.status, 200);
  assert.equal(r.body.app, "burguer-ia-whatsapp");
});

test("sem chave → 401", async () => {
  assert.equal((await call("GET", "/status")).status, 401);
  assert.equal((await call("GET", "/status", { headers: { authorization: "Bearer errada" } })).status, 401);
});

test("origem de outro site → 403, mesmo com chave", async () => {
  const r = await call("POST", "/send", { headers: { ...auth, origin: "https://site-malicioso.com" }, body: { phone: "1", text: "x" } });
  assert.equal(r.status, 403);
  assert.equal(sent.length, 0);
});

test("Host diferente de localhost (DNS rebinding) → 403", async () => {
  const r = await call("GET", "/", { headers: { host: "evil.example:80" } });
  assert.equal(r.status, 403);
});

test("preflight do sistema libera CORS e rede privada", async () => {
  const r = await call("OPTIONS", "/send", {
    headers: { origin: "https://www.burgerbot.site", "access-control-request-method": "POST", "access-control-request-private-network": "true" },
  });
  assert.equal(r.status, 204);
  assert.equal(r.headers["access-control-allow-origin"], "https://www.burgerbot.site");
  assert.equal(r.headers["access-control-allow-private-network"], "true");
});

test("envia com chave e origem certas", async () => {
  const r = await call("POST", "/send", { headers: { ...auth, origin: "https://www.burgerbot.site" }, body: { phone: "61999990000", text: "Saiu!" } });
  assert.equal(r.status, 200);
  assert.equal(r.body.ok, true);
  assert.deepEqual(sent.at(-1), { phone: "61999990000", text: "Saiu!" });
});

test("erro esperado vira código", async () => {
  const r = await call("POST", "/send", { headers: auth, body: { phone: "000", text: "oi" } });
  assert.equal(r.status, 422);
  assert.equal(r.body.error, "not_on_whatsapp");
});

test("JSON inválido → 400", async () => {
  const r = await new Promise((resolve) => {
    const req = http.request({ host: "127.0.0.1", port, method: "POST", path: "/send", headers: { host: `localhost:${port}`, ...auth } }, (res) => resolve(res.statusCode));
    req.end("{nao é json");
  });
  assert.equal(r, 400);
});

test("página local mostra a chave, mas não para outro site", async () => {
  const local = await call("GET", "/");
  assert.equal(local.status, 200);
  assert.ok(local.body.includes(TOKEN));
  const cross = await call("GET", "/", { headers: { origin: "https://www.burgerbot.site" } });
  assert.notEqual(cross.status, 200);
});

test("normalizeBrPhone", () => {
  assert.equal(normalizeBrPhone("(61) 99370-9608"), "5561993709608");
  assert.equal(normalizeBrPhone("061993709608"), "5561993709608");
  assert.equal(normalizeBrPhone("+55 61 3333-4444"), "556133334444");
  assert.equal(normalizeBrPhone("123"), null);
  assert.equal(normalizeBrPhone(""), null);
});
