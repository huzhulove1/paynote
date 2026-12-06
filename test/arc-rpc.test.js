import assert from "node:assert/strict";
import { createPublicClient, http } from "viem";
import { describe, it } from "node:test";
import { arcChain, readAccount, readNetwork } from "../src/arc.js";
import { DEFAULT_RPC } from "../src/config.js";

describe("Arc testnet RPC", () => {
  it("reads chain id 5042002, USDC decimals 6, and matching balance views", { timeout: 20_000 }, async () => {
    const client = createPublicClient({
      chain: arcChain(DEFAULT_RPC),
      transport: http(DEFAULT_RPC),
    });
    const network = await readNetwork(client);
    assert.equal(network.chainId, 5042002);
    assert.equal(network.erc20Decimals, 6);
    assert.match(network.blockNumber, /^\d+$/);
    const account = await readAccount(client, "0x875ef8f41ffe9af15d5f1c791da8a2bcb2d1551d");
    assert.equal(account.viewsMatch, true);
  });
});
