import { describe, expect, it } from "vitest";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

async function sourceFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async (entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return entry.isFile() && /\.(?:ts|tsx)$/.test(entry.name) ? [path] : [];
  }));
  return nested.flat();
}

describe("order module platform boundary", () => {
  it("does not import Node, Next.js or Cloudflare modules", async () => {
    const files = await sourceFiles(join(process.cwd(), "src/lib/orders"));
    const forbidden = /(?:from\s*|import\s*\()\s*["'](?:node:|next(?:\/|["'])|@cloudflare\/|@vercel\/)/;
    for (const file of files) expect(await readFile(file, "utf8"), file).not.toMatch(forbidden);
  });
});
