import type { APIRequestContext, Page } from "@playwright/test";
import { accessibilityViolations } from "./support/axe";
import { cspViolations, expect, test } from "./support/test";
import { createClient } from "@supabase/supabase-js";
import type { Database, Json } from "../../lib/supabase/database.types";
import { signInAsAdmin } from "./support/admin";
import { tabStops, tabTo } from "./support/keyboard";
import {
  E2E_CMS_ADMIN,
  E2E_DRAFT_SLUG,
  E2E_MAIL_DOMAIN,
  resolveLocalSupabase,
} from "./support/local-supabase";

/**
 * The CMS end to end, through the admin UI only: a project goes from draft to
 * published and back with the public site following each step, new
 * education, skills and experience appear on the public pages, and a
 * visitor's message is read, searched, archived, restored and deleted in the
 * inbox. Then one task done by keyboard alone, and every admin page checked
 * for focus rings, automated accessibility rules and tablet width. One sign-in
 * for the whole file (auth is rate limited per IP), so the tests run in order.
 * Everything created here is named "E2E …" or "e2e-…" and removed again.
 */
const local = resolveLocalSupabase();
test.skip(!local, "Needs the local Supabase stack: run `pnpm db:start` first.");
// Each test walks a whole workflow, polling public pages as it goes.
test.describe.configure({ mode: "serial", timeout: 120_000 });

const RUN = Date.now().toString(36);
const PROJECT = `E2E CMS project ${RUN}`;
const SLUG = `e2e-cms-project-${RUN}`;
const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

let page: Page;
let refusedByPolicy: string[] = [];
/** Settings and the résumé the tests may touch, restored exactly afterwards. */
let originalSettings: { key: string; value_json: Json }[] = [];
let originalResume: string | null | undefined;

const service = () =>
  createClient<Database>(local!.url, local!.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

/**
 * Admin pages stay mounted while hidden (Activity), so only visible fields count.
 * Labels match in part (required ones end in "(required)"); `exact` for a label
 * that's also part of another, like "Architecture" and "3D architecture".
 */
const field = (label: string, exact = false) =>
  page.getByLabel(label, { exact }).filter({ visible: true });
// The newest toast: an earlier one with the same text may still be on screen.
const toast = (text: string) =>
  page.getByText(text, { exact: true }).filter({ visible: true }).last();

async function confirmDialog(trigger: string, confirm: string) {
  await page.getByRole("button", { name: trigger, exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: confirm, exact: true }).click();
}

/** Public pages are cached; after a change they follow within a few seconds. */
async function expectPublic(
  request: APIRequestContext,
  path: string,
  check: (status: number, html: string) => void,
) {
  await expect(async () => {
    const response = await request.get(path);
    check(response.status(), await response.text());
  }).toPass({ timeout: 20_000, intervals: [500, 1_000, 2_000] });
}

/** What sticks out past the right edge of the screen, outside any box that clips or scrolls it. */
function overflowingElements(): Promise<string[]> {
  return page.evaluate(() => {
    const width = window.innerWidth;
    const found: string[] = [];
    if (document.documentElement.scrollWidth > width) {
      found.push(`the page is ${document.documentElement.scrollWidth}px wide`);
    }
    for (const element of Array.from(document.body.querySelectorAll("*"))) {
      const box = element.getBoundingClientRect();
      if (box.width === 0 || box.right <= width + 1) continue;
      let parent = element.parentElement;
      let contained = false;
      while (parent && parent !== document.body && !contained) {
        contained = /auto|scroll|hidden|clip/.test(getComputedStyle(parent).overflowX);
        parent = parent.parentElement;
      }
      if (!contained) {
        const text = element.textContent?.trim().slice(0, 40) ?? "";
        found.push(
          `<${element.tagName.toLowerCase()}> "${text}" ends at ${Math.round(box.right)}px`,
        );
      }
    }
    return found.slice(0, 5);
  });
}

test.beforeAll(async ({ browser }) => {
  const db = service();
  originalSettings = (await db.from("site_settings").select("key, value_json")).data ?? [];
  const { data: profile } = await db
    .from("profile")
    .select("resume_path")
    .eq("id", 1)
    .maybeSingle();
  originalResume = profile ? profile.resume_path : undefined;
  // A context of its own: the accessibility scan opens a second page beside this one.
  page = await (await browser.newContext()).newPage();
  refusedByPolicy = cspViolations(page);
  await signInAsAdmin(page, E2E_CMS_ADMIN);
});

// The admin's own page lives outside each test's context, so it is watched here.
test.afterEach(() => {
  expect(refusedByPolicy, "the Content Security Policy refused something").toEqual([]);
});

test.afterAll(async () => {
  await page?.context().close();
  // Safety net for a failed run; the tests clean up through the UI themselves.
  const db = service();
  await db.from("projects").delete().like("slug", `e2e-cms-project-${RUN}%`);
  await db.from("projects").delete().like("slug", `e2e-universe-${RUN}%`);
  await db.from("education").delete().like("qualification", `E2E Qualification ${RUN}%`);
  await db.from("education").delete().like("qualification", `E2E Keyboard ${RUN}%`);
  await db.from("skill_categories").delete().like("name", `E2E Group ${RUN}%`);
  await db.from("experience").delete().like("role_title", `E2E Role ${RUN}%`);
  const { data: files } = await db.storage.from("project-media").list("", {
    search: `cover-e2e-cover-${RUN}`,
  });
  const leftovers = (files ?? []).map((file) => file.name);
  if (leftovers.length > 0) await db.storage.from("project-media").remove(leftovers);
  await db.from("social_links").delete().like("label", `E2E Link ${RUN}%`);
  await db.from("contact_messages").delete().like("email", `%-${RUN}@${E2E_MAIL_DOMAIN}`);
  for (const key of ["sections", "contact"]) {
    const original = originalSettings.find((row) => row.key === key);
    if (original) await db.from("site_settings").upsert(original);
    else await db.from("site_settings").delete().eq("key", key);
  }
  if (originalResume !== undefined) {
    await db.from("profile").update({ resume_path: originalResume }).eq("id", 1);
  }
  const { data: resumes } = await db.storage
    .from("site-assets")
    .list("", { search: `resume-e2e-resume-${RUN}` });
  const stray = (resumes ?? []).map((file) => file.name);
  if (stray.length > 0) await db.storage.from("site-assets").remove(stray);
});

test("a project goes from draft to published, live edits, and back", async ({ request }) => {
  // Create: a private draft, opened in the editor.
  await page.goto("/admin/projects/new");
  await field("Title").fill(PROJECT);
  await page.getByRole("button", { name: "Create draft" }).click();
  await expect(page).toHaveURL(/\/admin\/projects\/[0-9a-f-]{36}$/);
  const editorUrl = page.url();
  await expect(page.getByRole("heading", { level: 1, name: PROJECT })).toBeVisible();
  expect((await request.get(`/projects/${SLUG}`)).status()).toBe(404);

  // Publishing needs the required fields first.
  await expect(page.getByRole("button", { name: "Publish…" })).toBeDisabled();
  await field("Category").fill("Agentic AI");
  await field("Ownership").fill("Solo project");
  await field("Tagline").fill(`First tagline ${RUN}`);
  await field("Summary").fill("An end-to-end test project.");
  await field("Problem and context").fill("Checking the CMS works.");
  await field("Architecture", true).fill("A browser, the app and the database.");
  await field("Evaluation and evidence").fill("Not formally evaluated yet.");
  await field("Limitations").fill("Exists only during the test run.");
  await field("Add to Technologies").fill("Playwright");
  await field("Add to Technologies").press("Enter");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(toast("Draft saved.")).toBeVisible();

  // Private preview renders the case study for the admin only.
  await page.getByRole("link", { name: "Preview", exact: true }).click();
  await expect(page).toHaveURL(`${editorUrl}/preview`);
  await expect(page.getByRole("heading", { level: 1, name: PROJECT })).toBeVisible();
  await expect(page.getByText(`First tagline ${RUN}`).first()).toBeVisible();
  expect((await request.get(`/projects/${SLUG}`)).status()).toBe(404);
  await page.getByRole("link", { name: "Back to the editor" }).click();
  await expect(page).toHaveURL(editorUrl);

  // Publish: the public page appears.
  await confirmDialog("Publish…", "Publish");
  await expect(toast("Published. The case study is live.")).toBeVisible();
  await expectPublic(request, `/projects/${SLUG}`, (status, html) => {
    expect(status).toBe(200);
    expect(html).toContain(`First tagline ${RUN}`);
    // It has no 3D architecture, so nothing links to one...
    expect(html).not.toContain("Explore this architecture in 3D");
  });
  // ...and the universe lists it with a link to its case study instead.
  await expectPublic(request, "/universe", (status, html) => {
    expect(status).toBe(200);
    expect(html).toContain(`href="/projects/${SLUG}"`);
  });

  // Editing a published case study updates the live page, no deploy needed.
  await field("Tagline").fill(`Second tagline ${RUN}`);
  await page.getByRole("button", { name: "Save and update live page" }).click();
  await expect(toast("Saved. The live case study is updated.")).toBeVisible();
  await expectPublic(request, `/projects/${SLUG}`, (status, html) => {
    expect(status).toBe(200);
    expect(html).toContain(`Second tagline ${RUN}`);
  });

  // A cover upload goes straight to Storage, then shows as in use in the library.
  const cover = page.getByRole("region", { name: "Cover image" });
  // exact: the upload form's own name ("Upload cover image") contains the words too.
  await cover.getByLabel("Cover image", { exact: true }).setInputFiles({
    name: `e2e-cover-${RUN}.png`,
    mimeType: "image/png",
    buffer: PNG_1X1,
  });
  await cover.getByLabel("Alt text").fill("E2E cover");
  await cover.getByRole("button", { name: "Upload cover" }).click();
  await expect(toast("Cover image saved.")).toBeVisible();
  await expect(cover.getByRole("img", { name: "E2E cover" })).toBeVisible();

  await page.goto("/admin/media");
  const fileRow = page
    .getByRole("listitem")
    .filter({ hasText: `Cover of “${PROJECT}”` })
    .filter({ has: page.getByRole("button", { name: "Delete…" }) });
  await expect(fileRow).toHaveCount(1);
  await expect(fileRow.getByRole("button", { name: "Delete…" })).toBeDisabled();

  // Unpublish: the page is gone again.
  await page.goto(editorUrl);
  await confirmDialog("Unpublish…", "Unpublish");
  await expect(toast("Unpublished. It's a private draft again.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Publish…" })).toBeVisible();
  await expectPublic(request, `/projects/${SLUG}`, (status) => expect(status).toBe(404));

  // Archive, restore, then delete for good (with its files).
  await confirmDialog("Archive…", "Archive");
  await expect(toast("Archived. It's hidden everywhere until you restore it.")).toBeVisible();
  await page.getByRole("button", { name: "Restore as draft" }).click();
  await expect(toast("Restored as a draft.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Publish…" })).toBeVisible();
  await confirmDialog("Delete…", "Delete project");
  await expect(page).toHaveURL(/\/admin\/projects$/);
  await expect(toast(`“${PROJECT}” was deleted.`)).toBeVisible();
  await expect(page.getByRole("link", { name: PROJECT })).toHaveCount(0);

  await page.goto("/admin/media");
  await expect(page.getByText(`cover-e2e-cover-${RUN}`).filter({ visible: true })).toHaveCount(0);
});

test("new education and skills appear on the About page", async ({ request }) => {
  const qualification = `E2E Qualification ${RUN}`;
  const group = `E2E Group ${RUN}`;
  const tool = `E2E Tool ${RUN}`;

  await page.goto("/admin/education");
  const addEducation = page.getByRole("region", { name: "Add a qualification" });
  // A textbox: the form's own name ("Add a qualification") would match a plain label search.
  await addEducation.getByRole("textbox", { name: "Qualification" }).fill(qualification);
  await addEducation.getByLabel("Institution").fill("E2E University");
  await addEducation.getByRole("button", { name: "Add qualification" }).click();
  await expect(toast("Added. It's on the About page and the résumé.")).toBeVisible();

  await page.goto("/admin/skills");
  const addGroup = page.getByRole("region", { name: "Add a group" });
  await addGroup.getByLabel("Group name").fill(group);
  await addGroup.getByRole("button", { name: "Add group" }).click();
  await expect(toast(`Group “${group}” added. Add its tools next.`)).toBeVisible();
  const addTool = page.getByRole("form", { name: `Add a tool to ${group}` });
  await addTool.getByLabel("Tool or skill").fill(tool);
  await addTool.getByRole("button", { name: "Add tool" }).click();
  await expect(toast(`“${tool}” added.`)).toBeVisible();

  await expectPublic(request, "/about", (status, html) => {
    expect(status).toBe(200);
    expect(html).toContain(qualification);
    expect(html).toContain(tool);
  });

  // Clean up through the UI; the About page follows.
  const groupSection = page.getByRole("region", { name: group });
  await groupSection.getByRole("button", { name: "Delete group…" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete group and tools" }).click();
  await expect(toast(`Group “${group}” and its tools were deleted.`)).toBeVisible();

  await page.goto("/admin/education");
  const row = page
    .getByRole("listitem")
    .filter({ hasText: qualification })
    .filter({ has: page.getByRole("button", { name: "Delete…" }) });
  // The dialog settles in, but focus is on Cancel at once and returns to the button on Esc.
  const remove = row.getByRole("button", { name: "Delete…" });
  await remove.click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(remove).toBeFocused();
  await remove.click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete entry" }).click();
  await expect(toast(`“${qualification}” was deleted.`)).toBeVisible();

  await expectPublic(request, "/about", (_status, html) => {
    expect(html).not.toContain(qualification);
    expect(html).not.toContain(tool);
  });
});

test("a published role shows the Experience page once it's switched on", async ({ request }) => {
  const role = `E2E Role ${RUN}`;

  await page.goto("/admin/experience/new");
  await field("Role title").fill(role);
  await field("Organisation").fill("E2E Labs");
  await field("Start date").fill("2024-01-15");
  await field("This is my current role").check();
  await expect(field("End date")).toBeDisabled();
  await field("Status").selectOption("published");
  await page.getByRole("button", { name: "Add role" }).click();
  await expect(page).toHaveURL(/\/admin\/experience$/);
  await expect(toast("Role added. It's on the Experience page.")).toBeVisible();

  await page.goto("/admin/settings");
  const pages = page.getByRole("region", { name: "Pages", exact: true });
  const switchedOn = await pages.getByLabel("Show the Experience page").isChecked();
  if (!switchedOn) {
    await pages.getByLabel("Show the Experience page").check();
    await pages.getByRole("button", { name: "Save pages" }).click();
    await expect(
      toast("Experience page switched on. It appears once a role is published."),
    ).toBeVisible();
  }

  await expectPublic(request, "/experience", (status, html) => {
    expect(status).toBe(200);
    expect(html).toContain(role);
  });
  await expectPublic(request, "/", (_status, html) => {
    expect(html).toContain('href="/experience"');
  });

  // Put everything back as it was.
  await page.goto("/admin/experience");
  const row = page
    .getByRole("listitem")
    .filter({ hasText: role })
    .filter({ has: page.getByRole("button", { name: "Delete…" }) });
  await row.getByRole("button", { name: "Delete…" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete role" }).click();
  await expect(toast(`“${role}” was deleted.`)).toBeVisible();
  if (!switchedOn) {
    await page.goto("/admin/settings");
    await pages.getByLabel("Show the Experience page").uncheck();
    await pages.getByRole("button", { name: "Save pages" }).click();
    await expect(toast("Experience page switched off.")).toBeVisible();
  }
});

test("links, page text and the résumé PDF reach the public pages", async ({ request }) => {
  const label = `E2E Link ${RUN}`;
  const address = `https://example.com/e2e-${RUN}`;

  // A new link shows on the Contact page, can move up the list, and goes again.
  await page.goto("/admin/social-links");
  const addLink = page.getByRole("region", { name: "Add a link" });
  await addLink.getByRole("textbox", { name: "Label" }).fill(label);
  await addLink.getByRole("textbox", { name: "Address" }).fill(address);
  await addLink.getByRole("button", { name: "Add link" }).click();
  await expect(toast(`“${label}” added.`)).toBeVisible();
  await expectPublic(request, "/contact", (_status, html) => expect(html).toContain(address));

  const links = page.getByRole("list", { name: "Links in page order" }).getByRole("listitem");
  const moveUp = page.getByRole("button", { name: `Move “${label}” up` });
  if (await moveUp.isEnabled()) {
    await moveUp.click();
    await expect(toast(`Moved “${label}” up.`)).toBeVisible();
    await expect(links.last()).not.toContainText(label);
  }
  const row = links.filter({ hasText: label });
  await row.getByRole("button", { name: "Delete…" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete link" }).click();
  await expect(toast(`“${label}” was deleted.`)).toBeVisible();
  await expectPublic(request, "/contact", (_status, html) => expect(html).not.toContain(address));

  // The Contact page heading is site text: change it, then put it back.
  await page.goto("/admin/settings");
  const contact = page.getByRole("region", { name: "Contact page", exact: true });
  const heading = contact.getByRole("textbox", { name: "Heading" });
  const originalHeading = await heading.inputValue();
  await heading.fill(`E2E heading ${RUN}`);
  await contact.getByRole("button", { name: "Save contact page" }).click();
  await expect(toast("Contact page text saved.")).toBeVisible();
  await expectPublic(request, "/contact", (_status, html) =>
    expect(html).toContain(`E2E heading ${RUN}`),
  );
  await heading.fill(originalHeading);
  await contact.getByRole("button", { name: "Save contact page" }).click();
  await expectPublic(request, "/contact", (_status, html) =>
    expect(html).not.toContain(`E2E heading ${RUN}`),
  );

  // Saving the profile unchanged works (and changes nothing).
  await page.goto("/admin/profile");
  if ((await page.getByRole("button", { name: "Save profile" }).count()) > 0) {
    await page.getByRole("button", { name: "Save profile" }).click();
    await expect(toast("Profile saved.")).toBeVisible();
  }

  // The résumé PDF, only when none is set: the test never replaces a real one.
  const resume = page.getByRole("region", { name: "Résumé PDF", exact: true });
  const canUpload = (await resume.getByRole("button", { name: "Upload PDF" }).count()) > 0;
  if (canUpload) {
    await resume.getByLabel("Résumé PDF", { exact: true }).setInputFiles({
      name: `e2e-resume-${RUN}.pdf`,
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n%%EOF\n"),
    });
    await resume.getByRole("button", { name: "Upload PDF" }).click();
    await expect(toast("Résumé PDF saved. The download link now serves it.")).toBeVisible();
    await expectPublic(request, "/resume", (_status, html) =>
      expect(html).toContain(`resume-e2e-resume-${RUN}`),
    );
    // The visitor's download: the link on the public page serves the PDF itself.
    const visitor = await page.context().browser()!.newPage();
    await visitor.goto("/resume");
    const href = await visitor.getByRole("link", { name: /Download.*PDF/i }).getAttribute("href");
    await visitor.close();
    expect(href).toContain(`resume-e2e-resume-${RUN}`);
    const pdf = await request.get(href!);
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()["content-type"]).toBe("application/pdf");
    expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
    await resume.getByRole("button", { name: "Remove PDF…" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Remove PDF" }).click();
    await expect(toast("Résumé PDF removed.")).toBeVisible();
    await expectPublic(request, "/resume", (_status, html) =>
      expect(html).not.toContain(`resume-e2e-resume-${RUN}`),
    );
  }
});

test("a 3D architecture is checked before it saves, and previews privately", async ({
  request,
}) => {
  const db = service();
  const title = `E2E Universe ${RUN}`;
  const { data: created, error } = await db
    .from("projects")
    .insert({ slug: `e2e-universe-${RUN}`, title })
    .select("id")
    .single();
  expect(error).toBeNull();
  const id = created!.id;
  const storedConfig = async () =>
    (await db.from("projects").select("scene_config").eq("id", id).single()).data?.scene_config;

  await page.goto(`/admin/projects/${id}`);
  const section = page.getByRole("region", { name: "3D architecture", exact: true });
  const json = section.getByLabel("Pipeline (JSON)");
  const save = section.getByRole("button", { name: "Save 3D architecture" });

  // Mistakes show while typing, and the save action refuses them too.
  await json.fill("{");
  await expect(section.getByText(/This isn.t valid JSON/)).toBeVisible();
  await save.click();
  await expect(toast("Check the highlighted fields.")).toBeVisible();
  await json.fill(
    JSON.stringify({
      version: 1,
      metaphor: "generic",
      stages: [{ id: "a", label: "A", description: "First.", kind: "input" }],
      edges: [{ from: "a", to: "b" }],
    }),
  );
  await expect(section.getByText(/No stage has the id “b”/)).toBeVisible();
  await save.click();
  await expect(toast("Check the highlighted fields.")).toBeVisible();
  expect(await storedConfig()).toBeNull();

  // A valid pipeline previews as a diagram, then saves.
  await json.fill("");
  await section.getByRole("button", { name: "Start from an example" }).click();
  await expect(section.getByText("Valid: 3 stages, 2 edges.")).toBeVisible();
  await expect(
    section.getByRole("img", { name: new RegExp(`Diagram of ${title}.s pipeline: 3 stages`) }),
  ).toBeVisible();
  await save.click();
  await expect(toast("3D architecture saved.")).toBeVisible();
  expect(await storedConfig()).toMatchObject({ version: 1, stages: [{ id: "request" }, {}, {}] });

  // The private 3D preview shows the draft's pipeline; the public universe doesn't list drafts.
  await section.getByRole("link", { name: "Preview in 3D" }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/projects/${id}/universe`));
  await expect(page.getByRole("heading", { level: 2, name: title })).toBeVisible();
  await expect(page.getByText("Preview · draft")).toBeVisible();
  const stages = page.getByRole("complementary").getByRole("list").last().getByRole("button");
  await expect(stages).toHaveCount(3);
  await expectPublic(request, "/universe", (status, html) => {
    expect(status).toBe(200);
    expect(html).not.toContain(title);
  });
  await page.getByRole("link", { name: "Exit" }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/projects/${id}$`));

  // Emptying the field removes the architecture.
  await section.getByLabel("Pipeline (JSON)").fill("");
  await section.getByRole("button", { name: "Save 3D architecture" }).click();
  await expect(
    toast(
      "3D architecture removed. In the universe this project now links straight to its case study.",
    ),
  ).toBeVisible();
  expect(await storedConfig()).toBeNull();
  await db.from("projects").delete().eq("id", id);
});

test("links to the Systems Universe appear only while it's switched on", async ({ request }) => {
  await page.goto("/admin/settings");
  const pages = page.getByRole("region", { name: "Pages", exact: true });
  const universeLinks = pages.getByLabel("Link to the Systems Universe");
  const save = pages.getByRole("button", { name: "Save pages" });
  const switchedOn = await universeLinks.isChecked();
  if (!switchedOn) {
    await universeLinks.check();
    await save.click();
    await expect(toast("Systems Universe links switched on.")).toBeVisible();
  }

  await expectPublic(request, "/", (_status, html) => {
    expect(html).toContain('href="/universe"');
  });
  await expectPublic(request, "/projects/emma", (_status, html) => {
    expect(html).toContain('href="/universe?project=emma"');
  });
  await expectPublic(request, "/projects/iris", (_status, html) => {
    expect(html).toContain('href="/universe?project=iris"');
  });
  await expectPublic(request, "/sitemap.xml", (_status, xml) => {
    expect(xml).toMatch(/\/universe<\/loc>/);
  });
  await expectPublic(request, "/universe", (_status, html) => {
    expect(html).not.toContain("noindex");
  });

  // Switched off, the links go; the page still works but stays out of search results.
  await universeLinks.uncheck();
  await save.click();
  await expect(
    toast(
      "Systems Universe links switched off. The page itself still works for anyone with the link.",
    ),
  ).toBeVisible();
  await expectPublic(request, "/", (_status, html) => {
    expect(html).not.toContain('href="/universe"');
  });
  await expectPublic(request, "/projects/emma", (_status, html) => {
    expect(html).not.toContain("Explore this architecture in 3D");
  });
  await expectPublic(request, "/sitemap.xml", (_status, xml) => {
    expect(xml).not.toMatch(/\/universe<\/loc>/);
  });
  await expectPublic(request, "/universe", (status, html) => {
    expect(status).toBe(200);
    expect(html).toContain("noindex");
  });

  if (switchedOn) {
    await universeLinks.check();
    await save.click();
    await expect(toast("Systems Universe links switched on.")).toBeVisible();
  }
});

test("the inbox: a visitor's message is read, searched, archived, restored and deleted", async ({
  request,
  baseURL,
}) => {
  const db = service();
  const sender = `E2E Sender ${RUN}`;
  const emailOf = (letter: string) => `sender-${letter}-${RUN}@${E2E_MAIL_DOMAIN}`;
  const statusOf = async (letter: string) =>
    (await db.from("contact_messages").select("status").eq("email", emailOf(letter)).single()).data
      ?.status;

  // One message arrives the way a visitor sends it; another is stored directly.
  const sent = await request.post("/api/contact", {
    headers: {
      origin: baseURL!,
      "x-forwarded-for": `2001:db8:${Math.floor(Math.random() * 0xffff).toString(16)}:1::1`,
    },
    data: {
      name: `${sender} A`,
      email: emailOf("a"),
      reason: "collaboration",
      message: `Hello from ${sender} A.\nShall we talk?`,
      website: "",
    },
  });
  expect(sent.status()).toBe(201);
  const stored = await db
    .from("contact_messages")
    .insert({ name: `${sender} B`, email: emailOf("b"), message: "Probably spam, (really)." })
    .select("id")
    .single();
  expect(stored.error).toBeNull();

  await page.goto("/admin/messages");
  const nav = page.getByRole("navigation", { name: "Admin" });
  await expect(nav.getByRole("link", { name: /^Messages \d+ unread$/ })).toBeVisible();

  // Search narrows the list to this run's two messages.
  await page.getByRole("searchbox", { name: "Search messages" }).fill(sender);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/messages\?q=/);
  const list = page.getByRole("list", { name: "Messages, newest first" });
  await expect(list.getByRole("listitem")).toHaveCount(2);

  // Opening a message shows all of it and marks it read.
  await list.getByRole("link", { name: new RegExp(`${sender} A`) }).click();
  const message = page.getByRole("article", { name: `Message from ${sender} A` });
  await expect(message).toContainText("Shall we talk?");
  await expect(message).toContainText("Collaboration");
  await expect(message.getByRole("link", { name: "Reply by email" })).toHaveAttribute(
    "href",
    `mailto:${emailOf("a")}?subject=Re%3A%20your%20message`,
  );
  await expect.poll(() => statusOf("a")).toBe("read");
  await expect(message.getByRole("button", { name: "Mark as unread" })).toBeVisible();

  // Marking it unread sticks while it stays open.
  await message.getByRole("button", { name: "Mark as unread" }).click();
  await expect(toast("Marked as unread.")).toBeVisible();
  await expect(message.getByRole("button", { name: "Mark as read" })).toBeVisible();
  expect(await statusOf("a")).toBe("unread");

  // Archived: out of the inbox, listed under Archived, and restored as it was.
  await message.getByRole("button", { name: "Archive" }).click();
  await expect(toast("Archived.")).toBeVisible();
  expect(await statusOf("a")).toBe("archived");
  await page.goto(`/admin/messages?q=${encodeURIComponent(sender)}`);
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await page
    .getByRole("navigation", { name: "Message views" })
    .getByRole("link", { name: "Archived" })
    .click();
  await list.getByRole("link", { name: new RegExp(`${sender} A`) }).click();
  await message.getByRole("button", { name: "Restore to inbox" }).click();
  await expect(toast("Moved back to the inbox.")).toBeVisible();
  expect(await statusOf("a")).toBe("unread");

  // Deleting asks first, then returns to the list.
  await page.goto(`/admin/messages/${stored.data!.id}`);
  const spam = page.getByRole("article", { name: `Message from ${sender} B` });
  await confirmDialog("Delete…", "Delete message");
  await expect(toast(`The message from ${sender} B was deleted.`)).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/messages$/);
  await expect(spam).toHaveCount(0);
  expect((await db.from("contact_messages").select("id").eq("email", emailOf("b"))).data).toEqual(
    [],
  );

  // Commas and brackets in a search are only text.
  await page.goto(`/admin/messages?q=${encodeURIComponent("Smith, (Jr)")}`);
  await expect(page.getByText("No messages match “Smith, (Jr)”")).toBeVisible();
});

/** Every admin page, with a draft project and a stored message to open. */
let adminPageList: Promise<string[]> | undefined;
function adminPages(): Promise<string[]> {
  adminPageList ??= (async () => {
    const { data: draft } = await service()
      .from("projects")
      .select("id")
      .eq("slug", E2E_DRAFT_SLUG)
      .single();
    const { data: message } = await service()
      .from("contact_messages")
      .insert({
        name: `E2E Tablet ${RUN}`,
        email: `tablet-${RUN}@${E2E_MAIL_DOMAIN}`,
        message: "A long line without spaces: " + "x".repeat(300),
      })
      .select("id")
      .single();
    return [
      "/admin",
      "/admin/projects",
      "/admin/projects/new",
      `/admin/projects/${draft!.id}`,
      "/admin/profile",
      "/admin/experience",
      "/admin/experience/new",
      "/admin/education",
      "/admin/skills",
      "/admin/social-links",
      "/admin/settings",
      "/admin/media",
      "/admin/messages",
      `/admin/messages/${message!.id}`,
    ];
  })();
  return adminPageList;
}

test("by keyboard alone: an entry is added, edited and deleted", async ({ request }) => {
  const qualification = `E2E Keyboard ${RUN}`;
  const renamed = `${qualification} (edited)`;
  await page.goto("/admin/education");

  // Add: Tab to each field, type, and submit with Enter from the last one.
  const add = page.getByRole("region", { name: "Add a qualification" });
  await tabTo(page, add.getByRole("textbox", { name: "Qualification" }));
  await page.keyboard.type(qualification);
  await page.keyboard.press("Tab");
  await expect(add.getByLabel("Institution")).toBeFocused();
  await page.keyboard.type("E2E University");
  await page.keyboard.press("Enter");
  await expect(toast("Added. It's on the About page and the résumé.")).toBeVisible();
  await expectPublic(request, "/about", (_status, html) => expect(html).toContain(qualification));

  // Edit: the row's disclosure opens with Enter, and Enter in a field saves.
  const row = page.getByRole("listitem").filter({ hasText: qualification });
  await page.goto("/admin/education");
  await tabTo(page, row.locator("summary"));
  await page.keyboard.press("Enter");
  const title = row.getByRole("textbox", { name: "Qualification" });
  await tabTo(page, title);
  await page.keyboard.press("End");
  await page.keyboard.type(" (edited)");
  await page.keyboard.press("Enter");
  await expect(toast("Saved.")).toBeVisible();
  await expectPublic(request, "/about", (_status, html) => expect(html).toContain(renamed));

  // Delete: the dialog opens on Cancel, so a stray Enter deletes nothing.
  await page.goto("/admin/education");
  const edited = page.getByRole("listitem").filter({ hasText: renamed });
  await tabTo(page, edited.getByRole("button", { name: "Delete…" }));
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await tabTo(page, dialog.getByRole("button", { name: "Delete entry" }), 4);
  await page.keyboard.press("Enter");
  await expect(toast(`“${renamed}” was deleted.`)).toBeVisible();
  await expectPublic(request, "/about", (_status, html) =>
    expect(html).not.toContain(qualification),
  );
});

test("every admin page shows a focus ring on every tab stop", async () => {
  for (const route of await adminPages()) {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const stops = await tabStops(page, 400);
    expect(stops.length, route).toBeGreaterThan(5);
    expect(
      stops.filter((stop) => !stop.ring).map((stop) => stop.name),
      `${route}: stops without a visible focus ring`,
    ).toEqual([]);
    expect(
      stops.filter((stop) => stop.covered).map((stop) => stop.name),
      `${route}: stops hidden behind something else`,
    ).toEqual([]);
  }
});

test("every admin page passes the automated accessibility checks", async () => {
  const routes = await adminPages();
  // The private preview of a draft's case study, too.
  const preview = `${routes.find((route) => /\/projects\/[0-9a-f-]{36}$/.test(route))}/preview`;
  // Every page is scanned before anything is reported, so one run lists them all.
  const failures: Record<string, string[]> = {};
  for (const route of [...routes, preview]) {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const violations = await accessibilityViolations(page);
    if (violations.length > 0) failures[route] = violations;
  }
  expect(failures).toEqual({});
});

test("every admin page fits a tablet screen, with a menu in place of the sidebar", async () => {
  // A tablet held upright is the narrowest screen the admin is built for.
  const laptop = page.viewportSize();
  await page.setViewportSize({ width: 768, height: 1024 });
  const routes = await adminPages();
  for (const route of routes) {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await overflowingElements(), `${route} at 768px`).toEqual([]);
  }

  // The sidebar folds into a menu that opens, navigates, and closes again.
  await page.goto("/admin");
  const nav = page.getByRole("navigation", { name: "Admin" });
  await expect(nav).toBeHidden();
  await page.getByRole("button", { name: "Menu" }).click();
  await nav.getByRole("link", { name: "Settings" }).click();
  await expect(page).toHaveURL(/\/admin\/settings$/);
  await expect(nav).toBeHidden();

  if (laptop) await page.setViewportSize(laptop);
});
