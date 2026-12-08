import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { expect, test } from "./support/test";
import { resolveLocalSupabase } from "./support/local-supabase";
import { scanBuild } from "../../scripts/lib/bundle-scan.mts";

/**
 * What every response carries, whatever produced it, and what the build keeps
 * out of the browser. That nothing a page does is refused by the policy is
 * checked in every other spec (support/test.ts).
 */
const local = resolveLocalSupabase();
test.skip(!local, "Needs the local Supabase stack: run `pnpm db:start` first.");
test.skip(({ isMobile }) => isMobile, "Headers don't depend on the screen.");

test("every kind of response carries the security headers", async ({ request }) => {
  const home = await request.get("/");
  const script = /\/_next\/static\/[^"']+\.js/.exec(await home.text())?.[0];
  expect(script, "a script on the home page").toBeTruthy();

  const responses = {
    "a prerendered page": home,
    "a case study": await request.get("/projects/emma"),
    "a 404": await request.get("/projects/does-not-exist"),
    "the admin login": await request.get("/admin/login"),
    "a redirect": await request.get("/admin", { maxRedirects: 0 }),
    "the contact endpoint": await request.post("/api/contact", { data: {} }),
    "the social card": await request.get("/opengraph-image"),
    "the sitemap": await request.get("/sitemap.xml"),
    "a script": await request.get(script!),
  };

  // Admin pages may also send an upload to Storage's signed-upload endpoint; no other page may.
  const storage = new URL(local!.url).origin;
  const admin = new Set(["the admin login", "a redirect"]);
  for (const [name, response] of Object.entries(responses)) {
    const headers = response.headers();
    const policy = headers["content-security-policy"] ?? "";
    expect(policy, name).toContain("default-src 'self'");
    expect(policy, name).toContain("frame-ancestors 'none'");
    expect(policy, name).toContain(
      admin.has(name)
        ? `connect-src 'self' ${storage}/storage/v1/object/upload/sign/;`
        : "connect-src 'self';",
    );
    expect(policy, name).not.toContain("unsafe-eval");
    // Images may come from the storage endpoint; nothing else may.
    expect(policy, name).toContain(`blob: ${storage};`);
    expect(headers["x-content-type-options"], name).toBe("nosniff");
    expect(headers["x-frame-options"], name).toBe("DENY");
    expect(headers["referrer-policy"], name).toBe("strict-origin-when-cross-origin");
    expect(headers["cross-origin-opener-policy"], name).toBe("same-origin");
    expect(headers["strict-transport-security"], name).toContain("max-age=");
    expect(headers["permissions-policy"], name).toContain("camera=()");
    expect(headers["x-powered-by"], name).toBeUndefined();
  }
});

test.describe("breaking the policy on purpose", () => {
  test.use({ policyGuard: false });

  test("a script, a request and a frame from another origin are all refused", async ({ page }) => {
    await page.goto("/about");
    const outcome = await page.evaluate(async () => {
      const blocked: string[] = [];
      document.addEventListener("securitypolicyviolation", (event) => {
        blocked.push(event.effectiveDirective);
      });
      // A script from another origin, a request to another origin, and a frame.
      const script = document.createElement("script");
      script.src = "https://example.com/x.js";
      document.head.append(script);
      const frame = document.createElement("iframe");
      frame.src = "https://example.com/";
      document.body.append(frame);
      await fetch("https://example.com/collect", { method: "POST", body: "x" }).catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 500));
      return blocked.sort();
    });
    expect(outcome).toEqual(["connect-src", "frame-src", "script-src-elem"]);
  });
});

test("the build sends no secret to the browser", () => {
  const { files, findings } = scanBuild(path.join(__dirname, "..", ".."), [local!.secretKey]);
  expect(files).toBeGreaterThan(50);
  expect(findings).toEqual([]);
});

// The script that checks a deployed address (docs/deployment.md) is run here
// against this build, so it keeps agreeing with what the site sends.
test("the live-site check passes against this build", async ({ baseURL }) => {
  test.setTimeout(120_000);
  const script = path.join(__dirname, "..", "..", "scripts", "check-live.mts");
  const run = await promisify(execFile)(process.execPath, [script, baseURL!]).catch(
    (error: { stdout?: string; stderr?: string; message?: string }) => error,
  );
  const output = `${run.stdout ?? ""}${run.stderr ?? ""}` || String(Reflect.get(run, "message"));
  expect(output).not.toMatch(/^FAIL/m);
  expect(output).toMatch(/\d+ passed, 0 failed/);
});
