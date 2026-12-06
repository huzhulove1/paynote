import { randomBytes } from "node:crypto";
import { parseUsdcAmount } from "./amounts.js";
import { validateDestination } from "./arc.js";
import { HttpError } from "./errors.js";

export function newNoteId() {
  return `pn_${randomBytes(8).toString("hex")}`;
}

export function parseTask(input) {
  const task = String(input ?? "").trim();
  if (!task) throw new HttpError(400, "Describe the work this note pays for.");
  if (task.length > 280) throw new HttpError(400, "Task must be 280 characters or fewer.");
  return task;
}

export function parsePayee(input) {
  try {
    return validateDestination(input);
  } catch (error) {
    throw new HttpError(400, error.message);
  }
}

export function parseAmount(input) {
  if (typeof input !== "string") {
    throw new HttpError(400, "Send amount as a string so the USDC decimals stay exact.");
  }
  try {
    return parseUsdcAmount(input);
  } catch (error) {
    throw new HttpError(400, error.message);
  }
}

export function parseActor(input, fallback = "user") {
  const actor = input == null || input === "" ? fallback : input;
  if (actor !== "user" && actor !== "local-agent") {
    throw new HttpError(400, 'Actor must be "user" or "local-agent".');
  }
  return actor;
}

export function buildNote({ task, amount, payee, actor }) {
  const parsed = parseAmount(amount);
  return {
    id: newNoteId(),
    task: parseTask(task),
    amount: parsed.text,
    amountNativeWei: parsed.nativeWei.toString(),
    payee: parsePayee(payee),
    createdBy: parseActor(actor),
    status: "open",
    createdAt: new Date().toISOString(),
    lastError: null,
    pendingTxHash: null,
    circleAttempt: null,
    settlement: null,
  };
}

export function toPublicNote(note) {
  return {
    id: note.id,
    task: note.task,
    amount: note.amount,
    payee: note.payee,
    createdBy: note.createdBy,
    status: note.status,
    createdAt: note.createdAt,
    lastError: note.lastError,
    pendingTxHash: note.pendingTxHash,
    circleTransactionId: note.circleAttempt?.transactionId ?? null,
    settlement: note.settlement,
  };
}
