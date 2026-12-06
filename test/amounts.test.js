import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { nativeAndErc20Match, parseUsdcAmount, trimDecimal } from "../src/amounts.js";
import { chooseMaxFeePerGas, MIN_MAX_FEE_WEI, TARGET_MAX_FEE_WEI } from "../src/arc.js";

describe("USDC amounts", () => {
  it("maps 1 USDC to 10^18 native wei", () => {
    const parsed = parseUsdcAmount("1");
    assert.equal(parsed.nativeWei, 10n ** 18n);
    assert.equal(parsed.text, "1");
  });

  it("keeps 6 decimal places and rejects a 7th", () => {
    assert.equal(parseUsdcAmount("0.000001").nativeWei, 10n ** 12n);
    assert.throws(() => parseUsdcAmount("0.0000001"), /6 decimal/);
  });

  it("caps the demo at 10 USDC", () => {
    assert.equal(parseUsdcAmount("10").text, "10");
    assert.throws(() => parseUsdcAmount("10.000001"), /10 USDC/);
    assert.throws(() => parseUsdcAmount("0"), /greater than 0/);
  });

  it("treats the ERC-20 balance as the native balance truncated by 10^12", () => {
    // Read from Arc testnet on 2026-12-06 for 0x875e…551d.
    const native = 21004508715040005894n;
    const erc20 = 21004508n;
    assert.equal(nativeAndErc20Match(native, erc20), true);
    assert.equal(nativeAndErc20Match(native, erc20 - 1n), false);
  });

  it("trims trailing zeros without eating a whole zero", () => {
    assert.equal(trimDecimal("1.5000"), "1.5");
    assert.equal(trimDecimal("0.0000"), "0");
    assert.equal(trimDecimal("10"), "10");
  });
});

describe("Arc fee floor", () => {
  it("uses at least 25 gwei and never goes under the 20 gwei floor", () => {
    assert.equal(chooseMaxFeePerGas(1n), TARGET_MAX_FEE_WEI);
    assert.ok(chooseMaxFeePerGas(1n) >= MIN_MAX_FEE_WEI);
    const high = 100n * 10n ** 9n;
    assert.equal(chooseMaxFeePerGas(high), high);
  });
});
