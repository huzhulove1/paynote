import { getAddress, isAddress, zeroAddress } from "viem";
import { privateKeyToAccount } from "viem/accounts";

export const DEFAULT_RPC = "https://rpc.testnet.arc.io";

function blank(value) {
  if (value == null) return "";
  return String(value).trim();
}

function normalizePrivateKey(value) {
  const trimmed = value.trim();
  const hex = trimmed.startsWith("0x") ? trimmed : `0x${trimmed}`;
  if (!/^0x[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error("ARC_SETTLEMENT_PRIVATE_KEY must be a 32-byte hex private key.");
  }
  return hex;
}

/**
 * Decide how a note will be settled.
 * circle-wallets: all three Circle sandbox variables are set.
 * arc-testnet: a local testnet private key is set and Circle is not.
 * sandbox: neither. Receipts stay on this computer.
 */
export function loadConfig(env = process.env) {
  const port = Number(blank(env.PORT) || 8787);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer from 1 to 65535.");
  }
  const host = blank(env.HOST) || "127.0.0.1";
  const rpcUrl = blank(env.ARC_TESTNET_RPC_URL) || DEFAULT_RPC;

  const apiKey = blank(env.CIRCLE_API_KEY);
  const entitySecret = blank(env.CIRCLE_ENTITY_SECRET);
  const walletAddress = blank(env.CIRCLE_WALLET_ADDRESS);
  const circleCount = [apiKey, entitySecret, walletAddress].filter(Boolean).length;
  if (circleCount !== 0 && circleCount !== 3) {
    throw new Error(
      "Set all of CIRCLE_API_KEY, CIRCLE_ENTITY_SECRET, and CIRCLE_WALLET_ADDRESS, or leave all three unset.",
    );
  }

  if (circleCount === 3) {
    if (!isAddress(walletAddress, { strict: false }) || walletAddress.toLowerCase() === zeroAddress) {
      throw new Error("CIRCLE_WALLET_ADDRESS must be a non-zero EVM address.");
    }
    const payer = getAddress(walletAddress);
    return {
      mode: "circle-wallets",
      port,
      host,
      rpcUrl,
      payer,
      account: null,
      circle: { apiKey, entitySecret, walletAddress: payer },
    };
  }

  const key = blank(env.ARC_SETTLEMENT_PRIVATE_KEY);
  if (key) {
    const account = privateKeyToAccount(normalizePrivateKey(key));
    return {
      mode: "arc-testnet",
      port,
      host,
      rpcUrl,
      payer: account.address,
      account,
      circle: null,
    };
  }

  return {
    mode: "sandbox",
    port,
    host,
    rpcUrl,
    payer: null,
    account: null,
    circle: null,
  };
}

export function modeCopy(mode) {
  if (mode === "circle-wallets") {
    return {
      label: "Circle Wallets",
      detail:
        "The next settlement calls Circle developer-controlled wallets on ARC-TESTNET. Testnet USDC only.",
    };
  }
  if (mode === "arc-testnet") {
    return {
      label: "Arc testnet",
      detail:
        "The next settlement broadcasts a native USDC transfer on Arc testnet. Testnet tokens only.",
    };
  }
  return {
    label: "Sandbox",
    detail:
      "Settlement is stored on this computer only. It is not an Arc transaction. Block number and balances below are live Arc testnet reads.",
  };
}
