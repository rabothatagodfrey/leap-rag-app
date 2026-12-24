import { describe, expect, it } from "vitest";
import { emailError, nameError } from "./validation";
import { passwordRules } from "./password-rules";

const strong = (p: string) => passwordRules.every((r) => r.test(p));

describe("sign-up checks on the website", () => {
  it.each(["thandi@gmail.com", "t.mokoena@company.co.za", " spaced@example.com "])("accepts the email %j", (e) =>
    expect(emailError(e)).toBeNull(),
  );
  it.each(["", "thandi@", "thandi@gmail", "no at sign.com", "two@@example.com", "a b@example.com"])("refuses the email %j", (e) =>
    expect(emailError(e)).not.toBeNull(),
  );
  it("stays fast on a very long, crafted email", () => {
    const start = performance.now();
    emailError("a@" + "a.".repeat(50_000) + "!");
    expect(performance.now() - start).toBeLessThan(100);
  });
  it.each(["Thandi Mokoena", "O'Neil-Smith", "Zoë"])("accepts the name %j", (n) => expect(nameError(n)).toBeNull());
  it.each(["", "1234", "<b>Hi</b>"])("refuses the name %j", (n) => expect(nameError(n)).not.toBeNull());
  it("treats a password as strong only when every rule is met", () => {
    expect(strong("Leap!leap123")).toBe(true);
    for (const weak of ["leap!leap123", "LEAP!LEAP123", "Leap!leapabc", "Leapleap123", "Le!1a"]) expect(strong(weak), weak).toBe(false);
  });
});
