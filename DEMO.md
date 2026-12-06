# Paynote demo script

About three minutes. Record the browser and, if you show a terminal, keep `.env` and private keys off camera.

Say at the start: Paynote is an independent demo by 胡槟. It is not a Circle product.

## 0:00 — Open the app

Start it with `npm install` (once) and `npm start`. Open http://127.0.0.1:8787.

Point at the banner.

- If it says **Sandbox**, say: settlement receipts stay on this computer. The block number is a live read from Arc testnet.
- If it says **Arc testnet** or **Circle Wallets**, say: the next settlement will broadcast testnet USDC. No mainnet funds.

Point at the chain id `5042002` and the block number. Refresh the page or wait a few seconds and show the block number move.

## 0:25 — Create a note

Click **Fill sample**.

The work is “Summarize the Paynote README into five bullets.” The amount is `0.05` USDC. The payee is the demo address this app created locally.

Click **Create note**. The note appears under Notes as open.

## 0:50 — Settle and read the receipt

Click the note, then **Settle in sandbox** (or **Settle on Arc testnet** if a signer is configured).

If the stamp says **SANDBOX**:

- Read the line that no Arc transaction was broadcast.
- Point at “Transaction hash: none.”
- Say this is the mode that runs with no API key and no funded wallet.

If the stamp says **ARC TESTNET**:

- Click the transaction hash.
- On the explorer, show the recipient, the amount, and that the fee is USDC.
- Say one included block is final on Arc.

## 1:30 — Live transfer, if the first receipt was sandbox

Skip this part if you already showed a real hash.

On camera, show `.env.example`, not a filled `.env`. Say the key comes from `npm run new-key`, and testnet USDC comes from https://faucet.circle.com for Arc Testnet.

After the key is funded, restart `npm start`. Show the banner change. Settle a new note for `0.05` USDC. Open the explorer link.

If the faucet has not arrived yet, say that, leave the sandbox receipt on screen, and do not pretend a hash exists.

## 2:15 — Local agent

Click **Run local agent**.

Say: this button calls Paynote’s own API. It does not call a language model. It is not Circle Agent Wallets. The receipt’s “Settled by local agent” line is that API call.

## 2:40 — What is not in this build

One sentence is enough:

Memos, a Circle-wallet daily cap, and USDC escrow on Arc testnet are the grant milestones. They are not in this demo. Mainnet is not in this demo.

Stop. Do not show analytics, user counts, or a company name. There are none.
