import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { DEMO_MAX_USDC } from "./amounts.js";
import { ARC_CHAIN_ID, USDC_ERC20, createArc, explorerAddressUrl } from "./arc.js";
import { createCircleClient, settleWithCircleWallets } from "./circle.js";
import { loadConfig, modeCopy } from "./config.js";
import { loadDotEnv } from "./env.js";
import { HttpError, redact } from "./errors.js";
import { buildNote, parseActor, toPublicNote } from "./notes.js";
import { loadOrCreateDemoPayee } from "./payee.js";
import { isPendingError, isRevertedError, performSettlement } from "./settle.js";
import { createStore } from "./store.js";

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "public");
const STATIC = {
  "/": "index.html",
  "/index.html": "index.html",
  "/app.js": "app.js",
  "/styles.css": "styles.css",
};
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
};

function secretsOf(config) {
  return [config.circle?.apiKey, config.circle?.entitySecret].filter(Boolean);
}

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "content-length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 20_000) throw new HttpError(400, "Request body is too large.");
    chunks.push(chunk);
  }
  if (size === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "Request body must be JSON.");
  }
}

async function safeBalance(arc, address) {
  try {
    return await arc.readAccount(address);
  } catch (error) {
    return { address, error: error.message };
  }
}

export async function createApp({ config, dataDir, arc, circleClient }) {
  const payee = await loadOrCreateDemoPayee(dataDir);
  const store = createStore(path.join(dataDir, "notes.json"));
  const chain = arc ?? createArc(config);
  let circle = circleClient ?? null;

  await store.update((data) => {
    for (const note of data.notes) {
      if (note.status === "settling") {
        note.status = "open";
        note.lastError =
          "The server restarted during settlement. Settle again to resume the same transfer if one was already submitted.";
      }
    }
  });

  async function circleAdapter() {
    if (!config.circle) throw new HttpError(400, "Circle Wallets is not configured.");
    if (!circle) circle = await createCircleClient(config.circle);
    return {
      client: circle,
      settleWithCircleWallets,
    };
  }

  async function status() {
    const copy = modeCopy(config.mode);
    let network = { ok: false, error: null };
    try {
      const read = await chain.readNetwork();
      network = {
        ok: true,
        chainId: read.chainId,
        chainName: "Arc Testnet",
        blockNumber: read.blockNumber,
        rpcUrl: config.rpcUrl,
        usdc: USDC_ERC20,
        erc20Decimals: read.erc20Decimals,
        nativeDecimals: 18,
        error: null,
      };
    } catch (error) {
      network = {
        ok: false,
        chainId: ARC_CHAIN_ID,
        chainName: "Arc Testnet",
        error: error.message,
      };
    }
    const payeeBalance = await safeBalance(chain, payee.address);
    const payerBalance = config.payer ? await safeBalance(chain, config.payer) : null;
    return {
      product: "Paynote",
      mode: config.mode,
      modeLabel: copy.label,
      modeDetail: copy.detail,
      network,
      payer: config.payer
        ? { address: config.payer, balance: payerBalance, explorerUrl: explorerAddressUrl(config.payer) }
        : null,
      payee: { address: payee.address, balance: payeeBalance, explorerUrl: explorerAddressUrl(payee.address) },
      limits: { maxUsdc: DEMO_MAX_USDC, decimals: 6 },
      affiliation: "Paynote is an independent demo by 胡槟 (Hu Bin). It is not affiliated with Circle.",
    };
  }

  async function findNote(id) {
    const notes = await store.list();
    return notes.find((note) => note.id === id) ?? null;
  }

  async function settleById(id, actor) {
    const claimed = await store.update((data) => {
      const note = data.notes.find((item) => item.id === id);
      if (!note) throw new HttpError(404, "No note with that id.");
      if (note.status === "settled") throw new HttpError(409, "This note is already settled.");
      if (note.status === "settling") throw new HttpError(409, "Settlement is already in progress.");
      note.status = "settling";
      note.lastError = null;
      return structuredClone(note);
    });

    try {
      const wallets = config.mode === "circle-wallets" ? await circleAdapter() : null;
      const settlement = await performSettlement({
        note: claimed,
        config,
        actor,
        arc: chain,
        circle: wallets,
        onPendingTx: async (hash) => {
          await store.update((data) => {
            const note = data.notes.find((item) => item.id === id);
            if (note) note.pendingTxHash = hash;
          });
        },
        onCircleAttempt: async (attempt) => {
          await store.update((data) => {
            const note = data.notes.find((item) => item.id === id);
            if (note) note.circleAttempt = attempt;
          });
          claimed.circleAttempt = attempt;
        },
      });
      const saved = await store.update((data) => {
        const note = data.notes.find((item) => item.id === id);
        note.status = "settled";
        note.settlement = settlement;
        note.lastError = null;
        note.pendingTxHash = settlement.txHash;
        return structuredClone(note);
      });
      return saved;
    } catch (error) {
      const message = error instanceof HttpError ? error.message : error.message;
      await store.update((data) => {
        const note = data.notes.find((item) => item.id === id);
        if (!note || note.status === "settled") return;
        note.status = "open";
        note.lastError = message;
        if (isRevertedError(error)) note.pendingTxHash = null;
      });
      const saved = toPublicNote(await findNote(id));
      if (error instanceof HttpError) {
        error.note = saved;
        throw error;
      }
      const wrapped = new HttpError(502, message);
      wrapped.note = saved;
      throw wrapped;
    }
  }

  async function handleApi(req, res, url) {
    if (req.method === "GET" && url.pathname === "/api/status") {
      sendJson(res, 200, await status());
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/notes") {
      const notes = await store.list();
      sendJson(res, 200, { notes: notes.map(toPublicNote).reverse() });
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/notes") {
      const body = await readJson(req);
      const note = buildNote({
        task: body.task,
        amount: body.amount,
        payee: body.payee || payee.address,
        actor: body.actor,
      });
      await store.update((data) => {
        data.notes.push(note);
      });
      sendJson(res, 201, { note: toPublicNote(note) });
      return;
    }
    const settleMatch = url.pathname.match(/^\/api\/notes\/(pn_[0-9a-f]{16})\/settle$/);
    if (req.method === "POST" && settleMatch) {
      const body = await readJson(req);
      const note = await settleById(settleMatch[1], parseActor(body.actor));
      sendJson(res, 200, { note: toPublicNote(note) });
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/agent/run") {
      const body = await readJson(req);
      const note = buildNote({
        task: body.task || "Summarize the Paynote README into five bullets",
        amount: body.amount || "0.05",
        payee: body.payee || payee.address,
        actor: "local-agent",
      });
      await store.update((data) => {
        data.notes.push(note);
      });
      try {
        const settled = await settleById(note.id, "local-agent");
        sendJson(res, 201, { note: toPublicNote(settled) });
      } catch (error) {
        if (error instanceof HttpError && error.note) {
          sendJson(res, error.status, { error: redact(error.message, secretsOf(config)), note: error.note });
          return;
        }
        throw error;
      }
      return;
    }
    sendJson(res, 404, { error: "Not found." });
  }

  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url || "/", "http://127.0.0.1");
      if (url.pathname.startsWith("/api/")) {
        await handleApi(req, res, url);
        return;
      }
      if (url.pathname === "/favicon.ico") {
        res.writeHead(204);
        res.end();
        return;
      }
      const fileName = STATIC[url.pathname];
      if (!fileName || req.method !== "GET") {
        sendJson(res, 404, { error: "Not found." });
        return;
      }
      const filePath = path.join(PUBLIC_DIR, fileName);
      const body = await readFile(filePath);
      res.writeHead(200, {
        "content-type": TYPES[path.extname(fileName)],
        "cache-control": "no-cache",
      });
      res.end(body);
    } catch (error) {
      const status = error instanceof HttpError ? error.status : 500;
      const message =
        error instanceof HttpError
          ? error.message
          : "Something went wrong while handling that request.";
      if (!(error instanceof HttpError)) {
        console.error(redact(error?.message || error, secretsOf(config)));
      }
      if (!res.headersSent) {
        const payload = { error: redact(message, secretsOf(config)) };
        if (error instanceof HttpError && error.note) payload.note = error.note;
        sendJson(res, status, payload);
      }
    }
  });

  return { server, demoPayee: payee.address };
}

function isDirectRun() {
  const arg = process.argv[1];
  if (!arg) return false;
  return import.meta.url === pathToFileURL(arg).href;
}

if (isDirectRun()) {
  const major = Number(process.versions.node.split(".")[0]);
  if (major < 22) {
    console.error("Paynote needs Node.js 22 or newer.");
    process.exit(1);
  }
  loadDotEnv();
  const config = loadConfig();
  const app = await createApp({
    config,
    dataDir: path.join(process.cwd(), "data"),
  });
  app.server.listen(config.port, config.host, () => {
    console.log(`Paynote (${config.mode}) at http://${config.host}:${config.port}`);
    if (config.payer) console.log(`Payer ${config.payer}`);
    console.log(`Demo payee ${app.demoPayee}`);
  });
}
