const MICRO = 1_000_000n;
const NATIVE_PER_MICRO = 1_000_000_000_000n; // 10^12: 18-decimal native vs 6-decimal ERC-20
const MAX_MICRO = 10n * MICRO; // 10 USDC demo cap

/**
 * Parse a human USDC string with at most 6 decimal places.
 * Returns the native 18-decimal wei amount used for an Arc value transfer.
 * 1 USDC = 10^18 native wei = 10^6 ERC-20 units.
 */
export function parseUsdcAmount(input) {
  const text = String(input ?? "").trim();
  if (!/^\d+(\.\d{1,6})?$/.test(text)) {
    throw new Error("Amount must be a USDC value with at most 6 decimal places.");
  }
  const [whole, frac = ""] = text.split(".");
  const micro = BigInt(whole) * MICRO + BigInt((frac + "000000").slice(0, 6));
  if (micro <= 0n) throw new Error("Amount must be greater than 0.");
  if (micro > MAX_MICRO) throw new Error("Amount must be 10 USDC or less in this demo.");
  return {
    text: formatMicro(micro),
    micro,
    nativeWei: micro * NATIVE_PER_MICRO,
  };
}

export function formatMicro(micro) {
  const value = BigInt(micro);
  const whole = value / MICRO;
  const frac = (value % MICRO).toString().padStart(6, "0").replace(/0+$/, "");
  return frac ? `${whole.toString()}.${frac}` : whole.toString();
}

/** True when the ERC-20 balance is the native balance truncated to 6 decimals. */
export function nativeAndErc20Match(nativeWei, erc20Raw) {
  return BigInt(nativeWei) / NATIVE_PER_MICRO === BigInt(erc20Raw);
}

export function trimDecimal(value) {
  const text = String(value);
  if (!text.includes(".")) return text;
  const trimmed = text.replace(/0+$/, "").replace(/\.$/, "");
  return trimmed === "" || trimmed === "-" ? "0" : trimmed;
}

export const DEMO_MAX_USDC = "10";
