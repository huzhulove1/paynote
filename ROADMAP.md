# Roadmap

Arc is the settlement layer for Paynote. USDC is the asset and the gas token. A note is not settled, in the sense that matters here, until the USDC move is included on Arc. One block inclusion is final.

Circle products are how a signer is held and, later, how very small payments can be batched. They do not replace Arc as the place the USDC ends up.

## Shipped in this repository

- A local app that creates a payment note for a piece of work and shows a receipt.
- Live reads of Arc testnet: chain id `5042002`, block number, native USDC balance (18 decimals), and ERC-20 `balanceOf` / `decimals` at `0x3600000000000000000000000000000000000000`.
- Sandbox settlement when no signer is configured. The receipt is labeled and has no transaction hash.
- A native USDC transfer on Arc testnet when `ARC_SETTLEMENT_PRIVATE_KEY` is set. Value is 18-decimal wei. `maxFeePerGas` stays at or above the 20 gwei floor.
- A Circle developer-controlled wallets path: `createTransaction` on `ARC-TESTNET` with that same USDC address, then `getTransaction` until `COMPLETE`. It runs only with a testnet API key, entity secret, and wallet address. It has not been executed against a live Circle account in this repo.
- A “local agent” that calls this app’s HTTP API. It does not call a model and it is not Circle Agent Wallets.

No mainnet. No users. The demo cap is 10 USDC per note so a testnet key cannot be asked for more than that by this UI.

## Milestone 1 — Put the note id on Arc

Use Arc’s Memo contract (`0x5294E9927c3306DcBaDb03fe70b92e01cCede505` on testnet) so a live settlement carries the note id. The receipt should show the memo, the transaction hash, the block, and the USDC fee taken from the receipt.

Acceptance: one Arc testnet transaction link in this repository, and the memo visible from that transaction. Sandbox receipts stay labeled and still have no hash.

## Milestone 2 — Circle Wallets as the payer, with a daily cap

Use a developer-controlled wallet on `ARC-TESTNET` as the payer I actually run, instead of a raw key in `.env`. Add a daily cap of 25 USDC, checked before `createTransaction`. A note that would cross the cap is rejected and nothing is sent. Keep the raw key as a fallback, and stop documenting it as the default.

Acceptance: a short video of a settlement signed by that Circle wallet, the Arc testnet transaction hash, and a test where the daily cap rejects the next note.

## Milestone 3 — Hold the USDC on Arc until release

Deploy a small escrow on Arc testnet. Funding a note locks USDC in the contract. Release pays the payee. Cancel returns it to the payer. The direct transfer shipped today remains the fallback if the escrow transaction cannot be built. This is a minimal contract, not a claim that the full ERC-8183 job standard is done.

Acceptance: the testnet contract address, one fund transaction, and one release transaction, with the UI showing which state the note is in.

## After this grant, not part of the 12,000 USDC ask

- Circle Gateway nanopayments for notes under one cent, with the batched USDC still settling on Arc.
- CCTP only if a payer’s USDC starts on another chain and has to arrive on Arc. Arc remains the ledger for the note.
- ERC-8004 agent identity only if an outside agent needs an onchain id. The local button in this repo does not need one.
- Mainnet only after Circle’s screening is finished and someone other than me is paying. Mainnet is not a milestone in this ask.

## Independence

There is no fee in the software today. The path I can describe is a fee on escrow release, taken in USDC, once a payer is someone other than me. I have not chosen a rate. One percent of the released amount is a hypothesis, not a price I have tested. I am not planning the project around a second grant.
