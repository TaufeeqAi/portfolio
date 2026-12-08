/**
 * Checks that the portfolio's outbound links resolve and point where they should,
 * for every project (drafts too, so links are right before publishing):
 *
 *   - GitHub repositories are public and belong to the GitHub account in the
 *     social links (a working link to someone else's repository fails);
 *   - LinkedIn posts load and are written by the LinkedIn profile in the social
 *     links (LinkedIn refuses automated visits to profiles, so the posts are how
 *     the profile is confirmed);
 *   - other links answer without an error, and every gallery image exists.
 *
 *   pnpm check:links            the hosted project (SUPABASE_DB_URL in .env.local)
 *   pnpm check:links --local    the local stack
 *
 * Read-only: it runs one read-only transaction and plain GET requests.
 */
import { connect, loadEnvLocal } from "./lib/db.mts";
import { readLocalStack } from "./lib/supabase-cli.mts";

const local = process.argv.includes("--local");
const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (compatible; portfolio-link-check/1.0; +https://github.com/vercel/next.js)",
  Accept: "text/html,application/json;q=0.9,*/*;q=0.8",
};

type Result = { status: "ok" | "warn" | "fail"; what: string; url: string; note: string };
const results: Result[] = [];
const record = (status: Result["status"], what: string, url: string, note: string) =>
  results.push({ status, what, url, note });

async function get(url: string): Promise<{ status: number; body: string }> {
  try {
    const response = await fetch(url, {
      headers: HEADERS,
      redirect: "follow",
      signal: AbortSignal.timeout(20_000),
    });
    return { status: response.status, body: await response.text() };
  } catch (error) {
    return { status: 0, body: error instanceof Error ? error.message : String(error) };
  }
}

function githubRepo(url: string): { owner: string; repo: string } | null {
  const match = /^https:\/\/github\.com\/([^/]+)\/([^/#?]+?)(?:\.git)?\/?$/.exec(url);
  return match ? { owner: match[1]!, repo: match[2]! } : null;
}

const linkedinHandle = (url: string) =>
  /^https:\/\/(?:www\.)?linkedin\.com\/in\/([^/?#]+)/.exec(url)?.[1] ?? null;

// ---------------------------------------------------------------------------
const client = await connect({ local });
let apiUrl: string;
let rows: {
  projects: {
    slug: string;
    status: string;
    repo_url: string | null;
    demo_url: string | null;
    video_url: string | null;
  }[];
  links: { label: string; url: string }[];
  media: { slug: string; storage_path: string }[];
};
try {
  await client.query("begin transaction read only");
  rows = {
    projects: (
      await client.query(
        "select slug, status, repo_url, demo_url, video_url from public.projects order by sort_order",
      )
    ).rows,
    links: (await client.query("select label, url from public.social_links order by sort_order"))
      .rows,
    media: (
      await client.query(
        `select p.slug, m.storage_path from public.project_media m
           join public.projects p on p.id = m.project_id order by p.sort_order, m.sort_order`,
      )
    ).rows,
  };
  await client.query("rollback");
} finally {
  await client.end();
}
if (local) {
  const stack = readLocalStack();
  if (!stack) throw new Error("The local stack isn't running. Start it with `pnpm db:start`.");
  apiUrl = stack.apiUrl;
} else {
  loadEnvLocal();
  apiUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  if (!apiUrl) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL in .env.local.");
}

const githubOwner = rows.links
  .map((link) => /^https:\/\/github\.com\/([^/?#]+)\/?$/.exec(link.url)?.[1])
  .find(Boolean);
const linkedinProfile = rows.links.find((link) => linkedinHandle(link.url));
const profileHandle = linkedinProfile ? linkedinHandle(linkedinProfile.url) : null;
let profileConfirmed = false;

// Social links.
for (const link of rows.links) {
  if (link.url.startsWith("mailto:")) continue;
  if (link.url === linkedinProfile?.url) continue; // confirmed through the posts below
  const { status } = await get(link.url);
  if (status >= 200 && status < 400)
    record("ok", `link: ${link.label}`, link.url, `HTTP ${status}`);
  else record("fail", `link: ${link.label}`, link.url, `HTTP ${status || "no answer"}`);
}

// Project links.
for (const project of rows.projects) {
  const label = `${project.slug} (${project.status})`;
  if (project.repo_url) {
    const repo = githubRepo(project.repo_url);
    if (!repo) {
      const { status } = await get(project.repo_url);
      record(
        status >= 200 && status < 400 ? "ok" : "fail",
        `${label}: repository`,
        project.repo_url,
        `HTTP ${status}`,
      );
    } else {
      const { status, body } = await get(`https://api.github.com/repos/${repo.owner}/${repo.repo}`);
      if (status !== 200) {
        record(
          "fail",
          `${label}: repository`,
          project.repo_url,
          `GitHub API answered ${status || "nothing"} (missing or private)`,
        );
      } else {
        const data = JSON.parse(body) as {
          private: boolean;
          archived: boolean;
          owner: { login: string };
        };
        if (data.private) record("fail", `${label}: repository`, project.repo_url, "private");
        else if (githubOwner && data.owner.login.toLowerCase() !== githubOwner.toLowerCase()) {
          record(
            "fail",
            `${label}: repository`,
            project.repo_url,
            `belongs to ${data.owner.login}, not ${githubOwner}`,
          );
        } else {
          record(
            data.archived ? "warn" : "ok",
            `${label}: repository`,
            project.repo_url,
            data.archived ? "public, archived" : "public",
          );
        }
      }
    }
  }
  for (const [kind, url] of [
    ["demo", project.demo_url],
    ["video", project.video_url],
  ] as const) {
    if (!url) continue;
    const { status, body } = await get(url);
    if (status < 200 || status >= 400) {
      record("fail", `${label}: ${kind}`, url, `HTTP ${status || "no answer"}`);
    } else if (/linkedin\.com\/(feed|posts)\//.test(url) && profileHandle) {
      const byOwner = body.includes(`/in/${profileHandle}`);
      if (byOwner) profileConfirmed = true;
      record(
        byOwner ? "ok" : "fail",
        `${label}: ${kind}`,
        url,
        byOwner ? `post by /in/${profileHandle}` : `post not by /in/${profileHandle}`,
      );
    } else {
      record("ok", `${label}: ${kind}`, url, `HTTP ${status}`);
    }
  }
}

if (linkedinProfile) {
  const { status, body } = await get(linkedinProfile.url);
  const title = /<title>([^<]*)<\/title>/.exec(body)?.[1]?.trim();
  if (profileConfirmed) {
    record("ok", "link: LinkedIn", linkedinProfile.url, "confirmed: the project posts link to it");
  } else {
    record(
      "warn",
      "link: LinkedIn",
      linkedinProfile.url,
      `not confirmed by any post (HTTP ${status}${title ? `, "${title}"` : ""}); check it by hand`,
    );
  }
}

// Gallery images.
for (const item of rows.media) {
  const url = `${apiUrl}/storage/v1/object/public/project-media/${encodeURIComponent(item.storage_path)}`;
  const { status } = await get(url);
  record(
    status === 200 ? "ok" : "fail",
    `${item.slug}: image`,
    item.storage_path,
    `HTTP ${status}`,
  );
}

// ---------------------------------------------------------------------------
const mark = { ok: "OK  ", warn: "WARN", fail: "FAIL" } as const;
for (const result of results) {
  console.log(`${mark[result.status]}  ${result.what}  ${result.url}  (${result.note})`);
}
const failed = results.filter((result) => result.status === "fail").length;
const warned = results.filter((result) => result.status === "warn").length;
console.log(`\n${results.length} checked: ${failed} failed, ${warned} to check by hand.`);
if (failed > 0) process.exit(1);
