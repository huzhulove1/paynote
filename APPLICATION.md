# Paynote — Circle Developer Grants answers

Applicant: 胡槟 (Hu Bin)
GitHub profile: https://github.com/huzhulove1
Program: Circle Developer Grants, Cohort 2 — Fall 2026 Batch
Portal: https://circle.questbook.app/
Grant id referenced on 2026-12-06: `6992785dfb7e884efacadb1e`
Ask: **12,000 USDC**
Use case: agentic economic activity, paid by a peer-to-peer USDC transfer on Arc

These sections are written in the first person so 胡槟 can paste them. They describe only what this repository does. They do not describe users, revenue, or a company.

## Before you paste

Fill these yourself. They are not in the answers below.

- Email, Telegram, and X/Twitter, if you have them
- The wallet that should receive a USDC grant, if you are selected
- A repository URL reviewers can open. A private draft is not enough.
- The demo video, recorded by you from [DEMO.md](DEMO.md)
- Milestone dates, if the form requires a calendar day. The answers below say “4 / 8 / 12 weeks after acceptance.” Pick days you can keep.

Read the answers once and delete any sentence you cannot defend in a call.

---

## Paste: proposal name

Paynote: USDC notes for agent work on Arc

## Paste: short bio

Hu Bin (胡槟), solo founder. TEM-8 English. I build with AI toolchains as an independent developer. No company and no prior startup. GitHub: huzhulove1.

If that field is shorter:

胡槟 (Hu Bin). Solo founder. TEM-8. AI toolchains. No company. github.com/huzhulove1

## Paste: tl;dr

Paynote turns a short piece of agent work into a USDC payment note and a receipt. Arc is where the USDC settles. The app runs today: it reads Arc testnet live, and it either writes a labeled sandbox receipt or broadcasts a real Arc testnet USDC transfer. I am a solo founder in mainland China. I have no company, no users, and no revenue. I am asking for 12,000 USDC.

## Paste: project description

Paynote is a settlement tool for a small piece of paid agent work. I write down the work, the amount, and the payee. The app issues a note. The payer, who today is me or a local API call, settles that note in USDC. The receipt shows whether the USDC actually moved.

The payer can be a person. The same HTTP endpoint can be called by software. The button in the demo labeled “local agent” is that call. It does not call a language model, and it is not Circle Agent Wallets. I build with AI toolchains, so the product is aimed at agent work, but I am not claiming an agent product I have not shipped.

The business, if it becomes one, is that tool: notes for paid work, settled in USDC on Arc. It is not a household remittance app. I am not in market. Nobody else has paid a note. I have not incorporated a company, and I do not have an overseas entity. I am applying as 胡槟.

Arc is the settlement layer. USDC is the asset and the gas token. A note is only settled onchain when an Arc transaction is included. Sandbox receipts are stored on the machine running the demo and are labeled SANDBOX, with no transaction hash, so they cannot be mistaken for volume.

## Paste: team

I am the only person on this project.

I am 胡槟 (Hu Bin). My GitHub account is huzhulove1. My English qualification is TEM-8. I work as an independent builder with AI toolchains. I am not naming an employer, because this application is not about an employer. I have no prior startup to list. I have no cofounder and no employees.

I live in mainland China. I am applying as myself. I will be the person who registers on the portal, records the demo, binds a payout wallet, and answers technical questions.

## Paste: what is already shipped

This repository is the working product.

- `npm install` then `npm start` opens a local UI at http://127.0.0.1:8787.
- With no secrets, the app still reads Arc testnet: chain id 5042002, the current block, the native USDC balance (18 decimals), and the ERC-20 balance at `0x3600000000000000000000000000000000000000` (6 decimals). Those two reads are one balance. The ERC-20 view truncates.
- Settling a note in that mode writes a sandbox receipt. It is labeled. It has no transaction hash. It is not broadcast.
- If I set `ARC_SETTLEMENT_PRIVATE_KEY` to a testnet key and fund it from the Circle faucet, settlement signs a native USDC transfer on Arc testnet. The value uses 18 decimals. The max fee per gas stays at or above Arc’s 20 gwei floor. The receipt stores the hash, the block, and the fee in USDC. One included block is treated as final.
- If I set a Circle testnet API key, entity secret, and developer-controlled wallet address, settlement calls `createTransaction` on blockchain `ARC-TESTNET` for that USDC contract and polls `getTransaction` until `COMPLETE`. I have not run this against a live Circle account. The code is in the repo and the request shape is tested with a stand-in client.
- A retry does not send a second transfer while a transaction hash or a Circle transaction id is already stored.
- The demo refuses amounts above 10 USDC and refuses any chain id other than 5042002.
- Secrets are read from environment variables. `.env.example` is committed. No API key and no private key is in the repo.
- License: MIT.

Not shipped: an onchain memo, a daily spend cap, escrow, Gateway, nanopayments, CCTP, Circle Agent Wallets, and mainnet. The local-agent button is not an integration with Circle’s Agent Stack.

## Paste: Circle and Arc

Arc testnet is integrated now.

Public RPC `https://rpc.testnet.arc.io`, chain id 5042002. This was checked against the chain on 2026-12-06 (`eth_chainId` returned `0x4cef52`). USDC’s `decimals()` on that address returned 6. A native transfer of 1 USDC on the testnet uses value `10^18`. Paynote sends that native value and shows both balance views. `npm test` repeats the chain-id and decimals read.

Circle developer-controlled wallets are integrated as a second signer, not as a second chain. The SDK is `@circle-fin/developer-controlled-wallets` 10.8.1. The call is `createTransaction` with `blockchain: "ARC-TESTNET"`, `tokenAddress: "0x3600000000000000000000000000000000000000"`, a decimal amount string, and fee level `MEDIUM`, then `getTransaction` with `waitForState: "COMPLETE"`. The USDC still moves on Arc. I need my own testnet key from the Circle console before this path can be recorded.

Circle products I am not integrating in this application: CCTP, Gateway, nanopayments, and Agent Wallets. Gateway nanopayments are the later path for sub-cent agent calls. They are outside this 12,000 USDC ask. If I build them, Arc remains where the batched USDC settles.

## Paste: roadmap

Arc stays the settlement layer.

1. Now: a note can be paid by a native USDC transfer on Arc testnet, or recorded as a labeled sandbox when no signer exists. A Circle wallet can be the signer when I supply testnet credentials.
2. First grant milestone: attach the note id with Arc’s Memo contract on testnet, and show that memo on the receipt.
3. Second: make a Circle developer-controlled wallet the payer I actually use, and enforce a 25 USDC daily cap before any Circle transfer.
4. Third: escrow the USDC in a small contract on Arc testnet, then release it to the payee or return it to the payer.
5. After the grant, and not part of this ask: Gateway nanopayments under one cent, CCTP only if USDC starts on another chain, and mainnet only after screening and after someone other than me is the payer.

The longer version is [ROADMAP.md](ROADMAP.md).

## Paste: milestones and ask

I am asking for **12,000 USDC**, paid as three milestones of 4,000 USDC. That is the bottom of the published range. I do not have traction that would support a larger grant. I am not asking for 100,000 USDC.

**Milestone 1 — 4,000 USDC. Note id on Arc.**
Four weeks after acceptance, if I accept that date on the form.
I send a testnet settlement through Arc’s Memo contract so the note id is on the transaction. The receipt shows the memo, the hash, the block, and the USDC fee. I add the transaction link to the repo.
Done when a reviewer can open that testnet transaction and see the memo. Sandbox receipts remain labeled and still have no hash.

**Milestone 2 — 4,000 USDC. Circle wallet as the payer, plus a daily cap.**
Eight weeks after acceptance.
I run Paynote with my own Circle testnet API key and a developer-controlled wallet on `ARC-TESTNET`. I add a daily cap of 25 USDC, checked before `createTransaction`. A note that would cross the cap is rejected and no transfer is created. I record a video of one settlement signed by that wallet.
Done when the video, the Arc transaction hash, and a test of the cap are in the repo. A raw testnet key may remain as a fallback. It will not be the documented default.

**Milestone 3 — 4,000 USDC. USDC sits on Arc until release.**
Twelve weeks after acceptance.
I deploy a small escrow on Arc testnet. Funding a note locks USDC in the contract. Release pays the payee. Cancel returns the USDC to the payer. This is a minimal contract. It is not a claim that I have implemented the whole ERC-8183 job standard.
Done when the contract address, one fund transaction, and one release transaction are on Arc testnet and the UI shows the state.

If a milestone date on the form has to be a calendar day, I will enter a day I can meet. I will not enter a day I copied without looking at it.

## Paste: traction

I have none to report.

- Users: 0
- Revenue: 0
- Pilots: none
- Partnerships: none
- Mainnet volume: none
- Testnet volume from other people: none

Sandbox receipts are not usage. A transfer I send to my own demo address is not a customer. I will not report either as traction.

## Paste: path toward independence

The grant would pay for the three milestones above: memo, Circle wallet with a cap, and testnet escrow. It would not pay me to invent users.

I am not depending on a second grant. The path I can actually describe is a fee, in USDC, taken when escrow releases a note to a payee who is not me. There is no fee in the software today. I have not chosen a rate. One percent of the released amount is a hypothesis, not a price I have tested, and not a forecast.

The numbers I would report later, starting from zero, are settled onchain notes, USDC volume on those notes, and distinct payee addresses. I would not count sandbox receipts.

Hosting for this demo is one local process. I do not have a hosting bill that this grant is meant to cover.

## Paste: screening and where I live

I am an individual in mainland China. I do not have an overseas company.

I have read Circle’s public grant page and the Developer Terms at https://console.circle.com/legal/developer-terms. Those terms bar sanctioned or restricted territories and require business use rather than purely household use. In the pages I checked on 2026-12-06, mainland China was not named as a restricted territory. That is not a statement that I will pass KYC, sanctions screening, or any other review. If I am a finalist I will complete the screenings Circle requires. A grant is not approved until that process is finished.

Paynote is aimed at paid work, not at household transfers.

## Paste: AI assistance

As of 2026-12-06 I could not find a published Circle policy on AI assistance for this grant application. If I am asked, I will say that the first version of this demo and these written answers were drafted with AI assistance, and that I reviewed them before submitting. I will not invent a policy, and I will not say that I wrote every line with no assistance.

## Paste: video

I have not recorded the video yet. The script is [DEMO.md](DEMO.md). I will record it myself before I submit. The honest sandbox video shows a live Arc block number and a receipt with no transaction hash. I will add one faucet-funded Arc testnet transfer if the faucet has credited my address before I record.

## Sources I checked on 2026-12-06

- https://www.circle.com/grant
- https://circle.questbook.app/ (Cohort 2 listed as open; I did not submit)
- https://developers.circle.com/wallets/dev-controlled/transfer-tokens-across-wallets
- https://developers.circle.com/agent-stack
- https://docs.arc.io/integrate/connect-to-arc
- https://docs.arc.io/arc/references/contract-addresses
- https://docs.arc.io/integrate/exchanges/withdrawals
- https://docs.arc.io/arc/references/gas-and-fees
- https://console.circle.com/legal/developer-terms
- Arc testnet RPC `eth_chainId`, USDC `decimals()`, and a comparison of native balance to `balanceOf` for one funded address
