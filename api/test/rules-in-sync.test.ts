import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// The website and the API each keep a copy of the password and name rules (they're separate
// packages). This fails the build if the two copies ever drift apart.
const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");
/** The rules part of a file, without its header comment. */
const body = (src: string) => src.replace(/^\/\*\*[\s\S]*?\*\/\s*/, "");

describe("the website and the API use the same rules", () => {
  it("password rules match exactly", () => {
    expect(body(read("../src/lib/password-rules.ts"))).toBe(body(read("../../web/src/lib/password-rules.ts")));
  });
  it("name rule matches", () => {
    const pattern = (src: string) => src.match(/const NAME_RE = (.+);/)?.[1];
    expect(pattern(read("../src/lib/validation.ts"))).toBeTruthy();
    expect(pattern(read("../src/lib/validation.ts"))).toBe(pattern(read("../../web/src/lib/validation.ts")));
  });
});

