import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { privateKeyToAccount } from "viem/accounts";
import { prepareNativeTransfer, readNetwork, TARGET_MAX_FEE_WEI } from "../src/arc.js";

function client(overrides = {}) {
  return {
    getChainId: async () => 5042002,
    getBlockNumber: async () => 99n,
    readContract: async ({ functionName }) => (functionName === "decimals" ? 6 : 0n),
    estimateGas: async () => 21000n,
    getGasPrice: async () => 1n,
    ...overrides,
  };
}

describe("Arc transfer preparation", () => {
  it("reads the testnet chain and builds a native transfer at the fee floor", async () => {
    const network = await readNetwork(client());
    assert.equal(network.chainId, 5042002);
    assert.equal(network.erc20Decimals, 6);

    const account = privateKeyToAccount(
      "0x1111111111111111111111111111111111111111111111111111111111111111",
    );
    const tx = await prepareNativeTransfer({
      client: client(),
      account,
      to: "0x0000000000000000000000000000000000000002",
      value: 10n ** 18n,
    });
    assert.equal(tx.value, 10n ** 18n);
    assert.equal(tx.maxFeePerGas, TARGET_MAX_FEE_WEI);
    assert.equal(tx.gas, 25200n);
  });

  it("refuses a chain that is not Arc testnet", async () => {
    await assert.rejects(
      () => readNetwork(client({ getChainId: async () => 1 })),
      /Arc testnet/,
    );
  });

  it("refuses the zero address", async () => {
    const account = privateKeyToAccount(
      "0x1111111111111111111111111111111111111111111111111111111111111111",
    );
    await assert.rejects(
      () =>
        prepareNativeTransfer({
          client: client(),
          account,
          to: "0x0000000000000000000000000000000000000000",
          value: 1n,
        }),
      /zero address/i,
    );
  });
});
