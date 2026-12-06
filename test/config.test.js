import assert from "node:assert/strict";
import { generatePrivateKey } from "viem/accounts";
import { describe, it } from "node:test";
import { loadConfig } from "../src/config.js";

describe("config", () => {
  it("defaults to sandbox", () => {
    const config = loadConfig({});
    assert.equal(config.mode, "sandbox");
    assert.equal(config.payer, null);
    assert.equal(config.circle, null);
  });

  it("uses a local key only when Circle is unset", () => {
    const config = loadConfig({ ARC_SETTLEMENT_PRIVATE_KEY: generatePrivateKey() });
    assert.equal(config.mode, "arc-testnet");
    assert.match(config.payer, /^0x[0-9a-fA-F]{40}$/);
  });

  it("prefers Circle wallets when all three values are set", () => {
    const config = loadConfig({
      CIRCLE_API_KEY: "TEST_API_KEY:secret",
      CIRCLE_ENTITY_SECRET: "11".repeat(32),
      CIRCLE_WALLET_ADDRESS: "0x0000000000000000000000000000000000000001",
      ARC_SETTLEMENT_PRIVATE_KEY: generatePrivateKey(),
    });
    assert.equal(config.mode, "circle-wallets");
    assert.equal(config.payer, "0x0000000000000000000000000000000000000001");
    assert.equal(config.account, null);
  });

  it("rejects a partial Circle configuration", () => {
    assert.throws(
      () => loadConfig({ CIRCLE_API_KEY: "present" }),
      /all three/,
    );
  });

  it("rejects a malformed local key", () => {
    assert.throws(() => loadConfig({ ARC_SETTLEMENT_PRIVATE_KEY: "0x1234" }), /32-byte/);
  });
});
