import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

const privateKey = generatePrivateKey();
const account = privateKeyToAccount(privateKey);

console.log("New Arc testnet signing key. It is not saved anywhere.");
console.log("Use it only on Arc testnet. Do not reuse a key that has held mainnet funds.");
console.log("");
console.log(`Address: ${account.address}`);
console.log(`Private key: ${privateKey}`);
console.log("");
console.log("Add this to .env, then request Arc Testnet USDC for the address at https://faucet.circle.com");
console.log(`ARC_SETTLEMENT_PRIVATE_KEY=${privateKey}`);
