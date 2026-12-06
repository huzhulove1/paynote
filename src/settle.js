import { HttpError } from "./errors.js";
import { toPublicNote } from "./notes.js";

function sandboxReceipt(note, actor, payer) {
  return {
    mode: "sandbox",
    onchain: false,
    label: "SANDBOX",
    detail: "This receipt is stored only on this computer. No Arc transaction was broadcast.",
    amount: note.amount,
    task: note.task,
    payee: note.payee,
    payer,
    actor,
    txHash: null,
    explorerUrl: null,
    blockNumber: null,
    feeUsdc: null,
    circleTransactionId: null,
    settledAt: new Date().toISOString(),
  };
}

function liveReceipt(note, actor, payer, mode, detail, result) {
  return {
    mode,
    onchain: true,
    label: "ARC TESTNET",
    detail,
    amount: note.amount,
    task: note.task,
    payee: note.payee,
    payer: result.from || payer,
    actor,
    txHash: result.txHash,
    explorerUrl: result.explorerUrl,
    blockNumber: result.blockNumber ?? null,
    feeUsdc: result.feeUsdc ?? null,
    circleTransactionId: result.circleTransactionId ?? null,
    settledAt: new Date().toISOString(),
  };
}

/**
 * Settle one open note. The caller marks the note "settling" first.
 * Pending hashes and Circle attempts are resumed instead of paid twice.
 */
export async function performSettlement({ note, config, actor, arc, circle, onPendingTx, onCircleAttempt }) {
  if (config.mode === "sandbox") {
    if (note.pendingTxHash || note.circleAttempt?.transactionId || note.circleAttempt?.idempotencyKey) {
      throw new HttpError(
        409,
        "This note already has a live transfer in progress. Refusing to cover it with a sandbox receipt.",
      );
    }
    return sandboxReceipt(note, actor, null);
  }

  if (config.payer && note.payee.toLowerCase() === config.payer.toLowerCase()) {
    throw new HttpError(400, "Payee is the same address as the payer.");
  }

  if (config.mode === "arc-testnet") {
    if (note.pendingTxHash) {
      const confirmed = await arc.confirmTransfer(note.pendingTxHash);
      return liveReceipt(
        note,
        actor,
        config.payer,
        "arc-testnet",
        "Included on Arc testnet. One block inclusion is final. This receipt resumed a transfer that was already submitted.",
        { ...confirmed, from: config.payer, to: note.payee },
      );
    }
    const sent = await arc.sendNativeUsdc({
      to: note.payee,
      value: BigInt(note.amountNativeWei),
      onHash: onPendingTx,
    });
    return liveReceipt(
      note,
      actor,
      config.payer,
      "arc-testnet",
      "Included on Arc testnet. One block inclusion is final. Gas is USDC.",
      sent,
    );
  }

  const sent = await circle.settleWithCircleWallets({
    note,
    walletAddress: config.payer,
    amount: note.amount,
    client: circle.client,
    onAttempt: onCircleAttempt,
  });
  let confirmed = {};
  try {
    confirmed = await arc.confirmTransfer(sent.txHash);
  } catch {
    // Circle already reported the transfer complete. Keep the hash if the RPC read lags.
  }
  return liveReceipt(
    note,
    actor,
    config.payer,
    "circle-wallets",
    "Settled by a Circle developer-controlled wallet on ARC-TESTNET. Included on Arc. One block inclusion is final.",
    { ...sent, ...confirmed, from: sent.from, to: sent.to },
  );
}

export function isPendingError(error) {
  return error?.code === "PENDING";
}

export function isRevertedError(error) {
  return error?.code === "REVERTED";
}

export function publicNoteError(note) {
  return note ? toPublicNote(note) : null;
}
