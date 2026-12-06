import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export function createStore(file) {
  let chain = Promise.resolve();

  function exclusive(fn) {
    const run = chain.then(
      () => fn(),
      () => fn(),
    );
    chain = run.then(
      () => {},
      () => {},
    );
    return run;
  }

  async function read() {
    try {
      const parsed = JSON.parse(await readFile(file, "utf8"));
      if (!parsed || !Array.isArray(parsed.notes)) return { notes: [] };
      return parsed;
    } catch (error) {
      if (error.code === "ENOENT") return { notes: [] };
      throw error;
    }
  }

  async function write(data) {
    await mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.tmp`;
    await writeFile(tmp, JSON.stringify(data, null, 2));
    await rename(tmp, file);
  }

  return {
    exclusive,
    async update(mutator) {
      return exclusive(async () => {
        const data = await read();
        const result = await mutator(data);
        await write(data);
        return result;
      });
    },
    async list() {
      return exclusive(async () => (await read()).notes);
    },
  };
}
