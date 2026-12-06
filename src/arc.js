import {
  createPublicClient,
  createWalletClient,
  formatUnits,
  getAddress,
  http,
  isAddress,
  zeroAddress,
} from "viem";
import { nativeAndErc20Match, trimDecimal } from "./amounts.js";

/** Arc testnet, confirmed against https://docs.arc.io/integrate/connect-to-arc on 2026-12-06. */
export const ARC_CHAIN_ID = 5042002;

export const ARC_TESTNET = {
  id: ARC_CHAIN_ID,
  name: "Arc Testnet",
  nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 },
  rpcUrls: { default: { http: ["https://rpc.testnet.arc.io"] } },
  blockExplorers: {
    default: { name: "Arc Testnet Explorer", url: "https://explorer.testnet.arc.io" },
  },
};

/** ERC-20 interface for native USDC. 6 decimals. Same balance as the native 18-decimal view. */
export const USDC_ERC20 = "0x3600000000000000000000000000000000000000";

export const MIN_MAX_FEE_WEI = 20_000_000_000n;
export const TARGET_MAX_FEE_WEI = 25_000_000_000n;
export const PRIORITY_FEE_WEI = 1_000_000_000n;

const ERC20_ABI = [
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "decimals",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint8" }],
  },
];

export function arcChain(rpcUrl) {
  return {
    ...ARC_TESTNET,
    rpcUrls: { default: { http: [rpcUrl] } },
  };
}

export function explorerTxUrl(hash) {
  return `https://explorer.testnet.arc.io/tx/${hash}`;
}

export function explorerAddressUrl(address) {
  return `https://explorer.testnet.arc.io/address/${address}`;
}

export function chooseMaxFeePerGas(gasPrice) {
  const price = BigInt(gasPrice);
  const chosen = price > TARGET_MAX_FEE_WEI ? price : TARGET_MAX_FEE_WEI;
  if (chosen < MIN_MAX_FEE_WEI) {
    throw new Error("Refusing to send: maxFeePerGas is below Arc's 20 gwei floor.");
  }
  if (PRIORITY_FEE_WEI > chosen) {
    throw new Error("Refusing to send: priority fee is above maxFeePerGas.");
  }
  return chosen;
}

export function validateDestination(address) {
  if (!isAddress(address, { strict: false })) {
    throw new Error("Payee must be a valid EVM address.");
  }
  if (address.toLowerCase() === zeroAddress) {
    throw new Error('Transfer to the zero address reverts on Arc ("Zero address not allowed").');
  }
  return getAddress(address);
}

export async function readNetwork(client) {
  const chainId = await client.getChainId();
  if (chainId !== ARC_CHAIN_ID) {
    throw new Error(
      `RPC chain id is ${chainId}. Paynote only settles on Arc testnet (${ARC_CHAIN_ID}).`,
    );
  }
  const blockNumber = await client.getBlockNumber();
  const erc20Decimals = await client.readContract({
    address: USDC_ERC20,
    abi: ERC20_ABI,
    functionName: "decimals",
  });
  return {
    chainId,
    blockNumber: blockNumber.toString(),
    erc20Decimals: Number(erc20Decimals),
  };
}

export async function readAccount(client, address) {
  const checksum = getAddress(address);
  const nativeWei = await client.getBalance({ address: checksum });
  let erc20Raw = null;
  try {
    erc20Raw = await client.readContract({
      address: USDC_ERC20,
      abi: ERC20_ABI,
      functionName: "balanceOf",
      args: [checksum],
    });
  } catch {
    erc20Raw = null;
  }
  const viewsMatch = erc20Raw == null ? null : nativeAndErc20Match(nativeWei, erc20Raw);
  return {
    address: checksum,
    nativeWei: nativeWei.toString(),
    nativeUsdc: trimDecimal(formatUnits(nativeWei, 18)),
    erc20Raw: erc20Raw == null ? null : erc20Raw.toString(),
    erc20Usdc: erc20Raw == null ? null : trimDecimal(formatUnits(erc20Raw, 6)),
    viewsMatch,
    explorerUrl: explorerAddressUrl(checksum),
  };
}

export async function prepareNativeTransfer({ client, account, to, value }) {
  await readNetwork(client);
  const destination = validateDestination(to);
  if (destination.toLowerCase() === account.address.toLowerCase()) {
    throw new Error("Payee is the same address as the payer.");
  }
  if (value <= 0n) throw new Error("Amount must be greater than 0.");
  const gas = await client.estimateGas({
    account: account.address,
    to: destination,
    value,
  });
  const gasPrice = await client.getGasPrice();
  return {
    to: destination,
    value,
    gas: (gas * 12n) / 10n,
    maxFeePerGas: chooseMaxFeePerGas(gasPrice),
    maxPriorityFeePerGas: PRIORITY_FEE_WEI,
  };
}

function feeUsdc(receipt) {
  const price = receipt.effectiveGasPrice ?? 0n;
  return trimDecimal(formatUnits(receipt.gasUsed * price, 18));
}

export async function sendNativeUsdc({ client, walletClient, account, to, value, onHash }) {
  const tx = await prepareNativeTransfer({ client, account, to, value });
  const hash = await walletClient.sendTransaction(tx);
  if (onHash) await onHash(hash);
  const receipt = await client.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") {
    const error = new Error(`Transfer ${hash} reverted on Arc testnet. The note was not settled.`);
    error.code = "REVERTED";
    error.txHash = hash;
    throw error;
  }
  return {
    txHash: hash,
    explorerUrl: explorerTxUrl(hash),
    blockNumber: receipt.blockNumber.toString(),
    feeUsdc: feeUsdc(receipt),
    from: account.address,
    to: tx.to,
  };
}

export async function confirmNativeTransfer({ client, hash }) {
  let receipt;
  try {
    receipt = await client.waitForTransactionReceipt({ hash, timeout: 20_000 });
  } catch (error) {
    const wrapped = new Error(
      `Transfer ${hash} is not in a block yet. Wait, then settle again. Paynote will not submit a second transfer while this one is open.`,
    );
    wrapped.code = "PENDING";
    wrapped.cause = error;
    throw wrapped;
  }
  if (receipt.status !== "success") {
    const error = new Error(`Transfer ${hash} reverted on Arc testnet. You can settle the note again.`);
    error.code = "REVERTED";
    error.txHash = hash;
    throw error;
  }
  return {
    txHash: hash,
    explorerUrl: explorerTxUrl(hash),
    blockNumber: receipt.blockNumber.toString(),
    feeUsdc: feeUsdc(receipt),
  };
}

export function createArc(config) {
  const chain = arcChain(config.rpcUrl);
  const client = createPublicClient({ chain, transport: http(config.rpcUrl) });
  const walletClient = config.account
    ? createWalletClient({ account: config.account, chain, transport: http(config.rpcUrl) })
    : null;
  return {
    async readNetwork() {
      return readNetwork(client);
    },
    async readAccount(address) {
      return readAccount(client, address);
    },
    async sendNativeUsdc(args) {
      if (!walletClient || !config.account) {
        throw new Error("No Arc settlement key is configured.");
      }
      return sendNativeUsdc({ client, walletClient, account: config.account, ...args });
    },
    async confirmTransfer(hash) {
      return confirmNativeTransfer({ client, hash });
    },
  };
}
