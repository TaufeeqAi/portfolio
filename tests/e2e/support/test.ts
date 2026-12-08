import { expect, test as base, type BrowserContext, type Page } from "@playwright/test";

/**
 * Every spec imports `test` from here, so each one also checks that nothing the
 * page did was refused by the site's Content Security Policy: the browser
 * reports a refusal as a console error. A page opened outside the test's own
 * context (browser.newPage()) is watched with cspViolations() directly.
 */
export function cspViolations(target: BrowserContext | Page): string[] {
  const found: string[] = [];
  target.on("console", (message) => {
    if (message.type() === "error" && /Content Security Policy/i.test(message.text())) {
      found.push(message.text());
    }
  });
  return found;
}

export const test = base.extend<{ policyGuard: boolean; cspGuard: void }>({
  /** Off only for a test that breaks the policy on purpose. */
  policyGuard: [true, { option: true }],
  cspGuard: [
    async ({ context, policyGuard }, use) => {
      const violations = cspViolations(context);
      await use();
      if (policyGuard) {
        expect(violations, "the Content Security Policy refused something").toEqual([]);
      }
    },
    { auto: true },
  ],
});

export { expect };
