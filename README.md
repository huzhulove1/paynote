# Paynote

Paynote is a small local app that turns a short piece of agent work into a USDC payment note and a receipt. Arc testnet is the settlement chain. The app reads that chain on every launch. A receipt is either a real Arc testnet transfer or a sandbox record that says so on its face.

This is an independent demo by 胡槟 (Hu Bin). It is not a Circle product and it is not affiliated with Circle.

There are no users, no revenue, and no company behind it.

## Run

Requires Node.js 22 or newer.

```bash
npm install
npm start
```

Open http://127.0.0.1:8787

That is the whole path. With no `.env` file, Paynote starts in **sandbox** mode:

- The block number, chain id, and USDC balances are read from Arc testnet (`https://rpc.testnet.arc.io`, chain id `5042002`).
- Settling a note writes a receipt on this computer. The receipt is labeled **SANDBOX** and has no transaction hash.
- Nothing is broadcast.

`npm test` checks the amount math, the sandbox and Circle request shapes, and one live Arc testnet read. The live read needs access to `rpc.testnet.arc.io`.

`npm run check` prints the current mode, chain id, and block number.

## What you can do in the UI

1. Describe a piece of work, an amount up to 10 USDC, and a payee. The payee field is filled with a demo address created on this machine.
2. **Create note**, then **Settle in sandbox**.
3. **Run local agent**. That button does not call a model. It posts the note to this app’s own API and settles it. It is not Circle Agent Wallets and it is not the Circle Agent Stack.

The demo address and its testnet key are written to `data/`, which git ignores. The key exists so you can move testnet USDC back out if you want to. Delete `data/` if you share the machine.

## Settle on Arc testnet

Use a new key that has never held mainnet funds.

```bash
npm run new-key
```

Put the printed line in `.env` (see `.env.example`). Request Arc Testnet USDC for that address at https://faucet.circle.com. Restart with `npm start`. The banner should say **Arc testnet**. The next settlement signs a native USDC transfer:

- value is 18-decimal native wei (`1` USDC = `10^18`)
- `maxFeePerGas` is at least 20 gwei (the app uses 25 gwei, or higher if the node suggests it)
- gas is USDC
- one included block is treated as final

The receipt then has a transaction hash and a link to https://explorer.testnet.arc.io.

If a transfer is submitted and the receipt is not saved, settling again waits on that same hash. It does not broadcast a second transfer.

## Settle with Circle Wallets

This path calls Circle’s developer-controlled wallets SDK (`@circle-fin/developer-controlled-wallets` 10.8.1). It follows the current transfer tutorial: `createTransaction` on blockchain `ARC-TESTNET`, token `0x3600000000000000000000000000000000000000`, then `getTransaction` until `COMPLETE`.

Create a **testnet** API key and an entity secret in the [Circle Console](https://console.circle.com). Create a developer-controlled wallet on `ARC-TESTNET`, fund it from the faucet, and set all three:

```bash
CIRCLE_API_KEY=<redacted>
CIRCLE_ENTITY_SECRET=<redacted>
CIRCLE_WALLET_ADDRESS=
```

If any one of them is set, the other two are required. When all three are set, they take priority over `ARC_SETTLEMENT_PRIVATE_KEY`. Restart the app. The banner should say **Circle Wallets**.

This repository does not contain a Circle API key. The Circle path is implemented and covered by a test with a stand-in client. It has not been run against a live Circle account.

A retry reuses the Circle transaction id already stored on the note. A `STUCK` transaction is not replaced with a second payment.

## What is real today, and what is not

| | Today |
| --- | --- |
| Arc testnet chain id, block, native balance, ERC-20 `balanceOf` and `decimals` | Live public RPC. No key. |
| Sandbox receipt | Local file `data/notes.json`. Labeled. No hash. |
| Native USDC transfer on Arc testnet | Real when `ARC_SETTLEMENT_PRIVATE_KEY` is set and funded. |
| Circle developer-controlled wallets transfer on `ARC-TESTNET` | Real code. Runs only with your testnet API key, entity secret, and wallet. |
| Local agent button | A call to this app’s HTTP API. No model. |
| Arc Memo contract, escrow, daily spend cap | Not built. See [ROADMAP.md](ROADMAP.md). |
| Gateway, nanopayments, CCTP, Agent Wallets, mainnet | Not built. Not in the current grant ask. |
| Users, revenue, a company | None. |

Arc has two views of one USDC balance. Native reads (`eth_getBalance`, transaction `value`) use 18 decimals. The ERC-20 interface at `0x3600000000000000000000000000000000000000` uses 6 decimals and truncates. Paynote shows both and sends the native value, which matches Circle’s Arc withdrawal guide and transfers observed on testnet (`value` of `1000000000000000000` for 1 USDC). One page of the gas guide shows `parseUnits("1", 6)` for a native send. This app does not follow that snippet.

Paynote will not sign for a chain id other than `5042002`.

## Demo video

The click-by-click script is [DEMO.md](DEMO.md). It is about three minutes. Record it yourself. A sandbox recording is honest if you say the receipt is local and then show the live block number. A stronger recording also shows one faucet-funded testnet transfer and the explorer page.

## Grant materials

- [APPLICATION.md](APPLICATION.md) — English answers to paste into the Circle grants portal
- [SUBMIT.md](SUBMIT.md) — Chinese steps for 胡槟, including what he has to do himself
- [ROADMAP.md](ROADMAP.md) — Arc as the USDC settlement layer

The portal is https://circle.questbook.app/. This repository does not submit the application.

## License

MIT. Copyright 2026 胡槟 (Hu Bin). See [LICENSE](LICENSE).
