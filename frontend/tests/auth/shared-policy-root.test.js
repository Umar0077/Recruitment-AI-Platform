import { expect, it } from "vitest";
import { existsSync } from "node:fs";
import { relative, resolve } from "node:path";
import config from "../../next.config.mjs";

it("includes the shared backend password contract inside both bundler roots", () => {
  const contract = resolve(process.cwd(), "../backend/src/common/password-policy.json");
  expect(existsSync(contract)).toBe(true);
  for (const root of [config.turbopack.root, config.outputFileTracingRoot]) {
    expect(relative(root, contract).startsWith("..")).toBe(false);
  }
});
