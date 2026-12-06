import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { createApp } from "../src/server.js";

const payerKey = generatePrivateKey();
const payer = privateKeyToAccount(payerKey).address;
const txHash = `0x${"12".repeat(32)}`;

function fakeArc() {
  const sends = [];
  return {
    sends,
    async readNetwork() {
      return { chainId: 5042002, blockNumber: "42", erc20Decimals: 6 };
    },
    async readAccount(address) {
      return {
        address,
        nativeWei: "0",
        nativeUsdc: "0",
        erc20Raw: "0",
        erc20Usdc: "0",
        viewsMatch: true,
        explorerUrl: `https://explorer.testnet.arc.io/address/${address}`,
      };
    },
    async sendNativeUsdc({ to, value, onHash }) {
      sends.push({ to, value: value.toString() });
      await onHash?.(txHash);
      return {
        txHash,
        explorerUrl: `https://explorer.testnet.arc.io/tx/${txHash}`,
        blockNumber: "43",
        feeUsdc: "0.00042",
        from: payer,
        to,
      };
    },
    async confirmTransfer(hash) {
      return {
        txHash: hash,
        explorerUrl: `https://explorer.testnet.arc.io/tx/${hash}`,
        blockNumber: "43",
        feeUsdc: "0.00042",
      };
    },
  };
}

async function start(config, arc, circleClient) {
  const dataDir = await mkdtemp(path.join(tmpdir(), "paynote-"));
  const app = await createApp({ config, dataDir, arc, circleClient });
  app.server.listen(0, "127.0.0.1");
  await once(app.server, "listening");
  const { port } = app.server.address();
  return { base: `http://127.0.0.1:${port}`, app, dataDir, close: () => new Promise((resolve) => app.server.close(resolve)) };
}

describe("HTTP sandbox", () => {
  let ctx;
  before(async () => {
    ctx = await start(
      { mode: "sandbox", payer: null, account: null, circle: null, rpcUrl: "https://rpc.testnet.arc.io" },
      fakeArc(),
    );
  });
  after(async () => {
    await ctx.close();
    await rm(ctx.dataDir, { recursive: true, force: true });
  });

  it("serves the page and a live-labeled status without secrets", async () => {
    const html = await (await fetch(`${ctx.base}/`)).text();
    assert.match(html, /胡槟/);
    assert.doesNotMatch(html, /胡榑/);
    assert.match(html, /Not affiliated with Circle/);
    const status = await (await fetch(`${ctx.base}/api/status`)).json();
    assert.equal(status.mode, "sandbox");
    assert.equal(status.network.chainId, 5042002);
    assert.equal(status.network.blockNumber, "42");
    assert.equal(JSON.stringify(status).includes("TEST_API_KEY"), false);
  });

  it("settles in sandbox with no transaction hash", async () => {
    const created = await fetch(`${ctx.base}/api/notes`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        task: "Summarize a brief",
        amount: "0.05",
        payee: "0x0000000000000000000000000000000000000002",
      }),
    });
    const { note } = await created.json();
    const settled = await fetch(`${ctx.base}/api/notes/${note.id}/settle`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ actor: "user" }),
    });
    const body = await settled.json();
    assert.equal(settled.status, 200);
    assert.equal(body.note.settlement.label, "SANDBOX");
    assert.equal(body.note.settlement.onchain, false);
    assert.equal(body.note.settlement.txHash, null);
    const again = await fetch(`${ctx.base}/api/notes/${note.id}/settle`, { method: "POST" });
    assert.equal(again.status, 409);
  });

  it("runs the local agent through the same sandbox receipt", async () => {
    const response = await fetch(`${ctx.base}/api/agent/run`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    const body = await response.json();
    assert.equal(response.status, 201);
    assert.equal(body.note.createdBy, "local-agent");
    assert.equal(body.note.settlement.actor, "local-agent");
    assert.equal(body.note.settlement.onchain, false);
  });
});

describe("HTTP arc testnet mode", () => {
  it("sends 1 USDC as 10^18 native wei and resumes that hash instead of sending twice", async () => {
    const arc = fakeArc();
    let sends = 0;
    arc.sendNativeUsdc = async ({ to, value, onHash }) => {
      sends += 1;
      arc.sends.push({ to, value: value.toString() });
      await onHash(txHash);
      if (sends === 1) {
        const error = new Error("Transfer is not in a block yet.");
        error.code = "PENDING";
        throw error;
      }
      throw new Error("second broadcast");
    };
    const ctx = await start(
      {
        mode: "arc-testnet",
        payer,
        account: { address: payer },
        circle: null,
        rpcUrl: "https://rpc.testnet.arc.io",
      },
      arc,
    );
    try {
      const created = await (
        await fetch(`${ctx.base}/api/notes`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            task: "Pay for a summary",
            amount: "1",
            payee: "0x0000000000000000000000000000000000000002",
          }),
        })
      ).json();
      const first = await fetch(`${ctx.base}/api/notes/${created.note.id}/settle`, { method: "POST" });
      const firstBody = await first.json();
      assert.equal(first.status, 502);
      assert.match(firstBody.error, /not in a block yet/);
      assert.equal(arc.sends[0].value, (10n ** 18n).toString());

      const second = await fetch(`${ctx.base}/api/notes/${created.note.id}/settle`, { method: "POST" });
      const secondBody = await second.json();
      assert.equal(second.status, 200);
      assert.equal(secondBody.note.settlement.onchain, true);
      assert.equal(secondBody.note.settlement.txHash, txHash);
      assert.equal(secondBody.note.settlement.label, "ARC TESTNET");
      assert.equal(sends, 1);
    } finally {
      await ctx.close();
      await rm(ctx.dataDir, { recursive: true, force: true });
    }
  });
});

describe("HTTP Circle Wallets mode", () => {
  it("settles through the Circle client and does not echo the API key", async () => {
    const circleClient = {
      async createTransaction(input) {
        assert.equal(input.blockchain, "ARC-TESTNET");
        return { data: { id: "circle-1", state: "INITIATED" } };
      },
      async getTransaction() {
        return { data: { transaction: { id: "circle-1", state: "COMPLETE", txHash } } };
      },
    };
    const ctx = await start(
      {
        mode: "circle-wallets",
        payer,
        account: null,
        circle: { apiKey: "TEST_API_KEY:do-not-leak", entitySecret: "entity-secret-value", walletAddress: payer },
        rpcUrl: "https://rpc.testnet.arc.io",
      },
      fakeArc(),
      circleClient,
    );
    try {
      const status = await (await fetch(`${ctx.base}/api/status`)).json();
      assert.equal(status.mode, "circle-wallets");
      assert.equal(JSON.stringify(status).includes("do-not-leak"), false);
      assert.equal(JSON.stringify(status).includes("entity-secret-value"), false);
      const response = await fetch(`${ctx.base}/api/agent/run`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ amount: "0.05", task: "Index a file" }),
      });
      const body = await response.json();
      assert.equal(response.status, 201);
      assert.equal(body.note.settlement.circleTransactionId, "circle-1");
      assert.equal(body.note.settlement.onchain, true);
      assert.equal(body.note.settlement.txHash, txHash);
    } finally {
      await ctx.close();
      await rm(ctx.dataDir, { recursive: true, force: true });
    }
  });
});
