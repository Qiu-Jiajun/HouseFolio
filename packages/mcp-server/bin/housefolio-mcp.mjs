#!/usr/bin/env node
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const args = process.argv.slice(2);
if (args.length && !(args.length === 2 && args[0] === "--vault" && args[1].trim())) {
  console.error("Usage: housefolio-mcp [--vault <directory>]");
  process.exitCode = 1;
} else {
  const load = createJiti(import.meta.url, {
    alias: { "@": fileURLToPath(new URL("../../../src", import.meta.url)) }, fsCache: false,
  });
  const { serve } = load("../src/protocol.ts");
  await serve(args[1]);
}
