import { describe, expect, it } from "vitest";
import { totp } from "../e2e/support/totp";

// RFC 6238 appendix B (SHA-1 seed "12345678901234567890"), last six digits.
const SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

describe("totp (the e2e authenticator)", () => {
  it.each([
    [59, "287082"],
    [1111111109, "081804"],
    [1111111111, "050471"],
    [1234567890, "005924"],
    [2000000000, "279037"],
  ])("matches the RFC test vector at %i s", (seconds, code) => {
    expect(totp(SECRET, seconds * 1000)).toBe(code);
  });

  it("ignores spacing and case in the secret", () => {
    expect(totp("gezd gnbv gy3t qojq gezd gnbv gy3t qojq", 59_000)).toBe("287082");
  });
});
