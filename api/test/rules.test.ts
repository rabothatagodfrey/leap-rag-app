import { describe, expect, it } from "vitest";
import { missingPasswordRules } from "../src/lib/password-rules.js";
import { nameError } from "../src/lib/validation.js";

describe("passwords", () => {
  it("lists what a weak password is missing", () => {
    expect(missingPasswordRules("password")).toEqual([
      "An uppercase letter (A–Z)",
      "A number (0–9)",
      "A symbol, like ! @ # or ?",
    ]);
  });
  it("accepts a strong one", () => expect(missingPasswordRules("Leap!leap123")).toEqual([]));
});

describe("names", () => {
  it.each(["Thandi Mokoena", "O'Neil-Smith", "Zoë", "Nomvula M. Dube"])("accepts %s", (n) => expect(nameError(n)).toBeNull());
  it.each(["", "   ", "1234", "<script>", "T", "a".repeat(61)])("refuses %j", (n) => expect(nameError(n)).not.toBeNull());
});
