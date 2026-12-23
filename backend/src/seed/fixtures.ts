import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateFixtures, type ValidatedFixtures } from "./validate.js";

export const FIXTURES_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../fixtures");

export async function loadFixtures(dir: string = FIXTURES_DIR): Promise<ValidatedFixtures> {
  const read = async (file: string): Promise<unknown> =>
    JSON.parse(await readFile(path.join(dir, file), "utf8"));
  return validateFixtures(await read("members.json"), await read("regions.json"));
}
