import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

/**
 * A local demo recipient so a testnet transfer has somewhere to go.
 * The key file is gitignored. It is a testnet address created on this machine.
 */
export async function loadOrCreateDemoPayee(dir) {
  const keyFile = path.join(dir, "demo-payee.key");
  try {
    const key = (await readFile(keyFile, "utf8")).trim();
    const account = privateKeyToAccount(key);
    return { address: account.address, keyFile };
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw new Error(
        `Could not read the demo payee key in data/demo-payee.key. Delete that file to generate a new demo payee.`,
      );
    }
  }
  const key = generatePrivateKey();
  const account = privateKeyToAccount(key);
  await mkdir(dir, { recursive: true });
  await writeFile(keyFile, `${key}\n`, { mode: 0o600 });
  await writeFile(path.join(dir, "demo-payee.address"), `${account.address}\n`);
  return { address: account.address, keyFile };
}
