import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { USDC_ERC20 } from "../src/arc.js";
import { settleWithCircleWallets } from "../src/circle.js";

const payee = "0x0000000000000000000000000000000000000002";
const payer = "0x0000000000000000000000000000000000000001";

function note(extra = {}) {
  return {
    id: "pn_abcdef0123456789",
    payee,
    amount: "0.05",
    circleAttempt: null,
    ...extra,
  };
}

describe("Circle Wallets settlement", () => {
  it("creates an ARC-TESTNET transfer and waits until COMPLETE", async () => {
    const calls = [];
    const attempts = [];
    const client = {
      async createTransaction(input) {
        calls.push(input);
        return { data: { id: "circle-tx-1", state: "INITIATED" } };
      },
      async getTransaction(input) {
        calls.push(input);
        assert.equal(input.waitForState, "COMPLETE");
        return { data: { transaction: { id: input.id, state: "COMPLETE", txHash: `0x${"ab".repeat(32)}` } } };
      },
    };
    const result = await settleWithCircleWallets({
      note: note(),
      walletAddress: payer,
      amount: "0.05",
      client,
      onAttempt: async (attempt) => attempts.push({ ...attempt }),
    });
    assert.equal(calls[0].blockchain, "ARC-TESTNET");
    assert.equal(calls[0].tokenAddress, USDC_ERC20);
    assert.deepEqual(calls[0].amount, ["0.05"]);
    assert.equal(calls[0].walletAddress, payer);
    assert.equal(result.txHash, `0x${"ab".repeat(32)}`);
    assert.match(result.explorerUrl, /explorer\.testnet\.arc\.io\/tx\//);
    assert.equal(attempts.at(-1).transactionId, "circle-tx-1");
  });

  it("does not create a second transfer when the saved Circle transaction already completed", async () => {
    let created = 0;
    const client = {
      async createTransaction() {
        created += 1;
        return { data: { id: "should-not-happen" } };
      },
      async getTransaction() {
        return {
          data: { transaction: { id: "circle-tx-9", state: "COMPLETE", txHash: `0x${"cd".repeat(32)}` } },
        };
      },
    };
    const result = await settleWithCircleWallets({
      note: note({ circleAttempt: { idempotencyKey: "already", transactionId: "circle-tx-9" } }),
      walletAddress: payer,
      amount: "0.05",
      client,
      onAttempt: async () => {},
    });
    assert.equal(created, 0);
    assert.equal(result.circleTransactionId, "circle-tx-9");
  });

  it("refuses to send again while a Circle transaction is STUCK", async () => {
    const client = {
      async createTransaction() {
        throw new Error("should not create");
      },
      async getTransaction() {
        return { data: { transaction: { id: "stuck-1", state: "STUCK" } } };
      },
    };
    await assert.rejects(
      () =>
        settleWithCircleWallets({
          note: note({ circleAttempt: { idempotencyKey: "k", transactionId: "stuck-1" } }),
          walletAddress: payer,
          amount: "0.05",
          client,
          onAttempt: async () => {},
        }),
      /STUCK/,
    );
  });
});
