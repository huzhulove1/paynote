const form = document.querySelector("#note-form");
const taskInput = document.querySelector("#task");
const amountInput = document.querySelector("#amount");
const payeeInput = document.querySelector("#payee");
const formError = document.querySelector("#form-error");
const banner = document.querySelector("#banner");
const facts = document.querySelector("#facts");
const balanceNote = document.querySelector("#balance-note");
const notesEl = document.querySelector("#notes");
const receiptEl = document.querySelector("#receipt");

let state = { status: null, notes: [], selectedId: null, busy: false };
const SAMPLE_TASK = "Summarize the Paynote README into five bullets";

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

async function api(path, options) {
  const response = await fetch(path, {
    headers: { "content-type": "application/json" },
    ...options,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.error || `Request failed (${response.status})`);
    error.note = body.note;
    throw error;
  }
  return body;
}

function fact(term, value, href) {
  const wrap = el("div");
  wrap.append(el("dt", null, term));
  const dd = el("dd");
  if (href && value) {
    const link = el("a", null, value);
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    dd.append(link);
  } else {
    dd.textContent = value || "—";
  }
  wrap.append(dd);
  return wrap;
}

function renderStatus() {
  const status = state.status;
  if (!status) return;
  const live = status.mode !== "sandbox";
  banner.className = `banner ${status.network?.ok === false ? "error" : live ? "live" : "sandbox"}`;
  banner.textContent = status.network?.ok === false
    ? `${status.modeLabel}. ${status.modeDetail} Arc read failed: ${status.network.error}`
    : `${status.modeLabel}. ${status.modeDetail}`;

  facts.replaceChildren();
  const network = status.network || {};
  facts.append(
    fact("Chain", network.ok ? `${network.chainName} (${network.chainId})` : "Arc testnet unreachable"),
    fact("Block", network.blockNumber),
    fact("USDC contract", network.usdc),
    fact("Decimals", network.ok ? `native ${network.nativeDecimals} / ERC-20 ${network.erc20Decimals}` : "—"),
    fact("Payer", status.payer?.address || "None (sandbox)", status.payer?.explorerUrl),
    fact("Demo payee", status.payee?.address, status.payee?.explorerUrl),
  );

  const lines = [];
  const payerBalance = status.payer?.balance;
  const payeeBalance = status.payee?.balance;
  if (payerBalance && !payerBalance.error) {
    lines.push(
      `Payer native balance ${payerBalance.nativeUsdc} USDC (18 decimals). ERC-20 balanceOf ${payerBalance.erc20Usdc ?? "unread"} USDC (6 decimals).`,
    );
    if (payerBalance.viewsMatch === true) {
      lines.push("Those two views are the same USDC balance. The ERC-20 view truncates to 6 decimals.");
    }
  }
  if (payeeBalance && !payeeBalance.error) {
    lines.push(`Demo payee native balance ${payeeBalance.nativeUsdc} USDC.`);
  }
  if (status.mode !== "sandbox" && payerBalance && payerBalance.nativeUsdc === "0") {
    lines.push("The payer has 0 USDC. Request Arc Testnet USDC from the Circle faucet before a live settlement.");
  }
  balanceNote.textContent = lines.join(" ");
  if (!payeeInput.value && status.payee?.address) payeeInput.value = status.payee.address;
}

function renderNotes() {
  notesEl.replaceChildren();
  if (state.notes.length === 0) {
    notesEl.append(el("p", "fine", "No notes yet."));
    return;
  }
  for (const note of state.notes) {
    const button = el("button", note.id === state.selectedId ? "note selected" : "note");
    button.type = "button";
    button.append(el("strong", null, note.task));
    button.append(el("div", "meta", `${note.amount} USDC · ${note.id}`));
    button.append(el("div", "meta", note.payee));
    const chip = el("span", `chip ${note.status}`, note.status);
    button.append(chip);
    if (note.lastError && note.status !== "settled") {
      button.append(el("div", "meta", note.lastError));
    }
    button.addEventListener("click", () => {
      state.selectedId = note.id;
      renderReceipt();
    });
    notesEl.append(button);
  }
}

function renderReceipt() {
  const note = state.notes.find((item) => item.id === state.selectedId);
  receiptEl.className = "receipt";
  receiptEl.replaceChildren();
  if (!note || !note.settlement) {
    receiptEl.classList.add("empty");
    receiptEl.append(
      el(
        "p",
        null,
        note
          ? note.lastError || "This note is still open."
          : "Settle a note to see a receipt. A sandbox receipt says SANDBOX and has no transaction hash.",
      ),
    );
    if (note && note.status === "open") {
      const settle = el("button", "primary", state.status?.mode === "sandbox" ? "Settle in sandbox" : "Settle on Arc testnet");
      settle.type = "button";
      settle.disabled = state.busy;
      settle.addEventListener("click", () => settleNote(note));
      receiptEl.append(settle);
    }
    return;
  }
  const settlement = note.settlement;
  const stamp = el("div", `stamp ${settlement.onchain ? "live" : "sandbox"}`, settlement.label);
  receiptEl.append(stamp);
  receiptEl.append(el("h3", null, `${settlement.amount} USDC`));
  receiptEl.append(el("p", null, settlement.detail));
  receiptEl.append(el("p", null, settlement.task));
  receiptEl.append(el("p", null, `Payee ${settlement.payee}`));
  receiptEl.append(el("p", null, `Payer ${settlement.payer || "sandbox, no signer"}`));
  receiptEl.append(el("p", null, `Settled by ${settlement.actor === "local-agent" ? "local agent" : "you"}`));
  if (settlement.txHash) {
    const line = el("p");
    line.append("Transaction ");
    const link = el("a", null, settlement.txHash);
    link.href = settlement.explorerUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    line.append(link);
    receiptEl.append(line);
  } else {
    receiptEl.append(el("p", null, "Transaction hash: none."));
  }
  if (settlement.blockNumber) receiptEl.append(el("p", null, `Block ${settlement.blockNumber}`));
  if (settlement.feeUsdc) receiptEl.append(el("p", null, `Fee ${settlement.feeUsdc} USDC`));
  if (settlement.circleTransactionId) {
    receiptEl.append(el("p", null, `Circle transaction ${settlement.circleTransactionId}`));
  }
}

async function refresh() {
  const [status, notes] = await Promise.all([api("/api/status"), api("/api/notes")]);
  state.status = status;
  state.notes = notes.notes;
  renderStatus();
  renderNotes();
  renderReceipt();
}

function liveConfirm(action) {
  if (state.status?.mode === "sandbox") return true;
  return window.confirm(`${action} This broadcasts testnet USDC on Arc. It does not use mainnet funds.`);
}

async function settleNote(note) {
  if (!liveConfirm("Settle this note?")) return;
  state.busy = true;
  formError.textContent = "";
  renderReceipt();
  try {
    const body = await api(`/api/notes/${note.id}/settle`, {
      method: "POST",
      body: JSON.stringify({ actor: "user" }),
    });
    state.selectedId = body.note.id;
    await refresh();
  } catch (error) {
    formError.textContent = error.message;
    await refresh().catch(() => {});
  } finally {
    state.busy = false;
    renderReceipt();
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  formError.textContent = "";
  try {
    const body = await api("/api/notes", {
      method: "POST",
      body: JSON.stringify({
        task: taskInput.value,
        amount: amountInput.value.trim(),
        payee: payeeInput.value.trim(),
        actor: "user",
      }),
    });
    state.selectedId = body.note.id;
    await refresh();
  } catch (error) {
    formError.textContent = error.message;
  }
});

document.querySelector("#fill-sample").addEventListener("click", () => {
  taskInput.value = SAMPLE_TASK;
  amountInput.value = "0.05";
  if (state.status?.payee?.address) payeeInput.value = state.status.payee.address;
});

document.querySelector("#run-agent").addEventListener("click", async () => {
  if (!liveConfirm("Run the local agent?")) return;
  formError.textContent = "";
  state.busy = true;
  try {
    const body = await api("/api/agent/run", {
      method: "POST",
      body: JSON.stringify({
        task: taskInput.value.trim() || SAMPLE_TASK,
        amount: amountInput.value.trim() || "0.05",
        payee: payeeInput.value.trim() || undefined,
      }),
    });
    state.selectedId = body.note.id;
    await refresh();
  } catch (error) {
    formError.textContent = error.message;
    if (error.note) state.selectedId = error.note.id;
    await refresh().catch(() => {});
  } finally {
    state.busy = false;
    renderReceipt();
  }
});

refresh().catch((error) => {
  banner.className = "banner error";
  banner.textContent = error.message;
});

setInterval(() => {
  refresh().catch(() => {});
}, 12000);
