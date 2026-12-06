import { randomUUID } from "node:crypto";
import { USDC_ERC20, explorerTxUrl } from "./arc.js";

const FAIL_STATES = new Set(["FAILED", "CANCELLED", "DENIED"]);

/**
 * Settle one note through Circle developer-controlled wallets on ARC-TESTNET.
 * `client` is the object returned by initiateDeveloperControlledWalletsClient.
 * `onAttempt` persists the idempotency key and transaction id before we wait,
 * so a retry does not create a second transfer.
 */
export async function settleWithCircleWallets({ note, walletAddress, amount, client, onAttempt }) {
  let attempt = note.circleAttempt ? { ...note.circleAttempt } : null;
  if (attempt?.transactionId) {
    const existing = await readOnce(client, attempt.transactionId);
    if (existing.state === "COMPLETE" && existing.txHash) {
      return receiptFrom(existing, walletAddress, note.payee);
    }
    if (existing.state === "STUCK") {
      throw new Error(
        `Circle transaction ${attempt.transactionId} is STUCK. It may still settle. Paynote will not send a second transfer. Check it in the Circle console.`,
      );
    }
    if (FAIL_STATES.has(existing.state)) {
      attempt = null;
    } else {
      const waited = await waitComplete(client, attempt.transactionId);
      return receiptFrom(waited, walletAddress, note.payee);
    }
  }

  if (!attempt) {
    attempt = { idempotencyKey: randomUUID(), transactionId: null };
    await onAttempt(attempt);
  }

  const created = await client.createTransaction({
    idempotencyKey: attempt.idempotencyKey,
    blockchain: "ARC-TESTNET",
    walletAddress,
    tokenAddress: USDC_ERC20,
    destinationAddress: note.payee,
    amount: [amount],
    fee: { type: "level", config: { feeLevel: "MEDIUM" } },
    refId: note.id,
  });
  const transactionId = created?.data?.id;
  if (!transactionId) {
    throw new Error("Circle did not return a transaction id. No receipt was saved.");
  }
  attempt = { ...attempt, transactionId };
  await onAttempt(attempt);

  const waited = await waitComplete(client, transactionId);
  return receiptFrom(waited, walletAddress, note.payee);
}

async function readOnce(client, id) {
  const response = await client.getTransaction({ id });
  const tx = response?.data?.transaction ?? response?.data ?? {};
  return {
    id,
    state: tx.state ?? "",
    txHash: tx.txHash || tx.tx_hash || null,
  };
}

async function waitComplete(client, id) {
  const response = await client.getTransaction({
    id,
    waitForState: "COMPLETE",
    pollingInterval: 2000,
    signal: AbortSignal.timeout(90_000),
  });
  const tx = response?.data?.transaction ?? {};
  const txHash = tx.txHash || tx.tx_hash || null;
  if (!txHash) {
    throw new Error(`Circle transaction ${id} finished without a transaction hash.`);
  }
  return { id, state: tx.state || "COMPLETE", txHash };
}

function receiptFrom(tx, payer, payee) {
  return {
    circleTransactionId: tx.id,
    txHash: tx.txHash,
    explorerUrl: explorerTxUrl(tx.txHash),
    from: payer,
    to: payee,
    state: tx.state,
  };
}

export async function createCircleClient({ apiKey, entitySecret }) {
  const mod = await import("@circle-fin/developer-controlled-wallets");
  if (typeof mod.initiateDeveloperControlledWalletsClient !== "function") {
    throw new Error(
      "This install of @circle-fin/developer-controlled-wallets does not export initiateDeveloperControlledWalletsClient.",
    );
  }
  return mod.initiateDeveloperControlledWalletsClient({ apiKey, entitySecret });
}
