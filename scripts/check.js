import path from "node:path";
import { fileURLToPath } from "node:url";
import { createArc } from "../src/arc.js";
import { loadConfig } from "../src/config.js";
import { loadDotEnv } from "../src/env.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);
loadDotEnv(path.join(root, ".env"));

const config = loadConfig();
const arc = createArc(config);
try {
  const network = await arc.readNetwork();
  console.log(
    JSON.stringify(
      {
        mode: config.mode,
        payer: config.payer,
        chainId: network.chainId,
        blockNumber: network.blockNumber,
        erc20Decimals: network.erc20Decimals,
      },
      null,
      2,
    ),
  );
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
