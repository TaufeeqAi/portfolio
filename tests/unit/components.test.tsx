import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminForm, SubmitButton } from "@/components/admin/admin-form";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { TextField } from "@/components/admin/fields";
import { ContactForm } from "@/components/contact/contact-form";
import { MobileMenu } from "@/components/layout/mobile-menu";
import { NavList } from "@/components/layout/nav-links";
import { ProjectCard } from "@/components/projects/project-card";
import { ProjectDirectory } from "@/components/projects/project-directory";
import { CHECK_THE_FORM, failed, succeeded } from "@/lib/admin/result";
import type { ProjectSummary } from "@/lib/content/types";

/**
 * The interactive components on their own, in jsdom: what they render, how they
 * answer the keyboard, and what they tell assistive technology. The browser
 * suite (tests/e2e) checks the same parts in the running site.
 */

afterEach(cleanup);

const NAV = [
  { label: "Work", href: "/projects" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

function project(overrides: Partial<ProjectSummary> & Pick<ProjectSummary, "slug" | "title">) {
  return {
    id: overrides.slug,
    category: "Agents",
    tagline: `${overrides.title} tagline`,
    summary: `${overrides.title} summary`,
    featured: false,
    sortOrder: 1,
    techStack: ["TypeScript"],
    tags: [],
    capabilityGroups: ["agents"],
    cover: null,
    repoUrl: null,
    demoUrl: null,
    evidencePoint: null,
    publishedAt: "2026-01-01T00:00:00Z",
    ...overrides,
  } satisfies ProjectSummary;
}

const PROJECTS = [
  project({ slug: "relay", title: "Relay", sortOrder: 1, techStack: ["MCP", "Python"] }),
  project({
    slug: "echo",
    title: "Echo",
    sortOrder: 2,
    capabilityGroups: ["voice"],
    techStack: ["WebRTC"],
    repoUrl: "https://github.com/example/echo",
  }),
  project({
    slug: "atlas",
    title: "Atlas",
    sortOrder: 3,
    capabilityGroups: ["retrieval", "agents"],
  }),
];

const titles = () =>
  screen.getAllByRole("article").map((card) => within(card).getByRole("heading"));

describe("primary navigation", () => {
  it("marks the current section, including on a page inside it", () => {
    render(<NavList items={NAV} pathname="/projects/relay" />);
    expect(screen.getByRole("link", { name: "Work" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "About" })).not.toHaveAttribute("aria-current");
  });

  it("sends Work to the home page's own section, and marks nothing without a path", () => {
    const { rerender } = render(<NavList items={NAV} pathname="/" />);
    expect(screen.getByRole("link", { name: "Work" })).toHaveAttribute("href", "/#work");
    rerender(<NavList items={NAV} pathname={null} />);
    expect(screen.getByRole("link", { name: "Work" })).toHaveAttribute("href", "/projects");
    for (const link of screen.getAllByRole("link")) {
      expect(link).not.toHaveAttribute("aria-current");
    }
  });
});

describe("mobile menu", () => {
  it("opens onto its first link, and Esc closes it and returns focus", async () => {
    const user = userEvent.setup();
    render(<MobileMenu items={NAV} />);
    const trigger = screen.getByRole("button", { name: "Menu" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const menu = screen.getByRole("navigation", { name: "Mobile" });
    expect(within(menu).getByRole("link", { name: "Work" })).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
  });
});

describe("project card", () => {
  it("is one link to the case study, with the repository as a second, named link", () => {
    render(<ProjectCard project={PROJECTS[1]!} />);
    const card = screen.getByRole("article");
    expect(within(card).getByRole("heading", { level: 3, name: "Echo" })).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: "Echo" })).toHaveAttribute(
      "href",
      "/projects/echo",
    );
    expect(within(card).getByRole("link", { name: "GitHub repository for Echo" })).toHaveAttribute(
      "href",
      "https://github.com/example/echo",
    );
    expect(within(card).getByText("Echo tagline")).toBeInTheDocument();
  });

  it("shows no repository link when there isn't one, and takes the heading level it is given", () => {
    render(<ProjectCard project={PROJECTS[0]!} headingLevel={2} />);
    expect(screen.getByRole("heading", { level: 2, name: "Relay" })).toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });
});

describe("work directory", () => {
  beforeEach(() => window.history.replaceState(null, "", "/projects"));

  it("lists everything, then narrows as the visitor types and keeps the view in the URL", async () => {
    const user = userEvent.setup();
    render(<ProjectDirectory projects={PROJECTS} />);
    expect(screen.getByRole("status")).toHaveTextContent("3 projects");
    expect(titles().map((title) => title.textContent)).toEqual(["Relay", "Echo", "Atlas"]);

    await user.type(screen.getByLabelText("Search"), "mcp");
    expect(screen.getByRole("status")).toHaveTextContent("1 of 3 projects");
    expect(titles().map((title) => title.textContent)).toEqual(["Relay"]);
    expect(window.location.search).toBe("?q=mcp");
  });

  it("filters by capability with toggle buttons that say whether they're on", async () => {
    const user = userEvent.setup();
    render(<ProjectDirectory projects={PROJECTS} />);
    const agents = screen.getByRole("button", { name: "Agents" });
    expect(agents).toHaveAttribute("aria-pressed", "false");

    await user.click(agents);
    expect(agents).toHaveAttribute("aria-pressed", "true");
    expect(titles().map((title) => title.textContent)).toEqual(["Relay", "Atlas"]);
    expect(window.location.search).toContain("capability=agents");

    await user.click(agents);
    expect(agents).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("status")).toHaveTextContent("3 projects");
  });

  it("offers only the capabilities some project has", () => {
    render(<ProjectDirectory projects={PROJECTS} />);
    expect(screen.queryByRole("button", { name: "Backend" })).toBeNull();
    expect(screen.getByRole("button", { name: "Voice" })).toBeInTheDocument();
  });

  it("sorts A to Z", async () => {
    const user = userEvent.setup();
    render(<ProjectDirectory projects={PROJECTS} />);
    await user.selectOptions(screen.getByLabelText("Sort"), "az");
    expect(titles().map((title) => title.textContent)).toEqual(["Atlas", "Echo", "Relay"]);
  });

  it("says when nothing matches and clears the filters from there", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/projects?q=quantum");
    render(<ProjectDirectory projects={PROJECTS} />);
    expect(screen.getByRole("status")).toHaveTextContent("No projects match");
    expect(screen.queryAllByRole("article")).toHaveLength(0);

    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByRole("status")).toHaveTextContent("3 projects");
    expect(window.location.search).toBe("");
  });
});

describe("contact form", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("lists the mistakes, marks the fields, and sends nothing", async () => {
    const user = userEvent.setup();
    render(<ContactForm fallbackEmail={null} />);
    await user.click(screen.getByRole("button", { name: "Send message" }));

    const summary = await screen.findByRole("alert");
    expect(summary).toHaveTextContent("3 things to fix");
    await waitFor(() => expect(summary).toHaveFocus());
    for (const label of ["Name", "Email", "Message"]) {
      const field = screen.getByLabelText(label, { exact: true });
      expect(field).toHaveAttribute("aria-invalid", "true");
      // The message under the field is announced with it.
      const described = field.getAttribute("aria-describedby") ?? "";
      expect(
        described.split(" ").some((id) => document.getElementById(id)?.textContent?.trim()),
      ).toBe(true);
    }
    expect(within(summary).getAllByRole("link")).toHaveLength(3);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("says the message was sent only after the server confirms it", async () => {
    const user = userEvent.setup();
    let confirm: (response: Response) => void = () => {};
    fetchMock.mockReturnValue(new Promise<Response>((resolve) => (confirm = resolve)));
    render(<ContactForm fallbackEmail={null} />);
    await user.type(screen.getByLabelText("Name", { exact: true }), "Ada");
    await user.type(screen.getByLabelText("Email", { exact: true }), "ada@example.com");
    await user.type(screen.getByLabelText("Message", { exact: true }), "Hello there.");
    await user.click(screen.getByRole("button", { name: "Send message" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/contact");
    expect(JSON.parse(String(init.body))).toMatchObject({
      name: "Ada",
      email: "ada@example.com",
      message: "Hello there.",
    });
    // Still waiting for the answer: nothing is claimed yet.
    expect(screen.queryByRole("heading", { name: "Message sent" })).toBeNull();

    confirm(Response.json({ ok: true }, { status: 201 }));
    const sent = await screen.findByRole("heading", { name: "Message sent" });
    await waitFor(() => expect(sent).toHaveFocus());
  });

  it("keeps what was written when the send fails, and never claims delivery", async () => {
    const user = userEvent.setup();
    fetchMock.mockRejectedValue(new TypeError("network down"));
    render(<ContactForm fallbackEmail="owner@example.com" />);
    await user.type(screen.getByLabelText("Name", { exact: true }), "Ada");
    await user.type(screen.getByLabelText("Email", { exact: true }), "ada@example.com");
    await user.type(screen.getByLabelText("Message", { exact: true }), "Hello there.");
    await user.click(screen.getByRole("button", { name: "Send message" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Your message wasn't sent");
    expect(screen.queryByRole("heading", { name: "Message sent" })).toBeNull();
    expect(screen.getByLabelText("Message", { exact: true })).toHaveValue("Hello there.");
  });
});

describe("admin form", () => {
  it("shows the server's field errors on the fields and moves focus to the first", async () => {
    const user = userEvent.setup();
    const action = vi.fn(async () => failed(CHECK_THE_FORM, { title: ["Enter a title."] }));
    render(
      <AdminForm action={action} label="Project">
        <TextField name="title" label="Title" required />
        <TextField name="tagline" label="Tagline" />
        <SubmitButton>Save</SubmitButton>
      </AdminForm>,
    );
    await user.type(screen.getByLabelText(/Tagline/), "A line");
    await user.click(screen.getByRole("button", { name: "Save" }));

    const title = screen.getByLabelText(/Title/);
    await waitFor(() => expect(title).toHaveAttribute("aria-invalid", "true"));
    expect(action).toHaveBeenCalledTimes(1);
    expect((action.mock.calls[0] as unknown as [FormData])[0].get("tagline")).toBe("A line");
    const error = screen.getByText("Enter a title.");
    expect(title.getAttribute("aria-describedby")).toContain(error.id);
    await waitFor(() => expect(title).toHaveFocus());
    expect(screen.getByLabelText(/Tagline/)).not.toHaveAttribute("aria-invalid");
    // What was typed stays.
    expect(screen.getByLabelText(/Tagline/)).toHaveValue("A line");
  });

  it("clears an add form after it succeeds", async () => {
    const user = userEvent.setup();
    const action = vi.fn(async () => succeeded("Added."));
    render(
      <AdminForm action={action} label="Add" resetOnSuccess>
        <TextField name="title" label="Title" />
        <SubmitButton>Add</SubmitButton>
      </AdminForm>,
    );
    await user.type(screen.getByLabelText(/Title/), "New entry");
    await user.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(screen.getByLabelText(/Title/)).toHaveValue(""));
  });
});

describe("confirm dialog", () => {
  // jsdom has no modal dialogs: the two methods the component calls, no more.
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    };
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    };
  });

  function renderDelete(action: () => Promise<ReturnType<typeof succeeded>>) {
    render(
      <ConfirmAction
        label="Delete…"
        title="Delete this entry?"
        confirmLabel="Delete entry"
        action={action}
      >
        <p>This can’t be undone.</p>
      </ConfirmAction>,
    );
  }

  it("opens on Cancel and does nothing until the owner confirms", async () => {
    const user = userEvent.setup();
    const action = vi.fn(async () => succeeded("Deleted."));
    renderDelete(action);
    const trigger = screen.getByRole("button", { name: "Delete…" });
    await user.click(trigger);

    const dialog = screen.getByRole("dialog", { name: "Delete this entry?" });
    expect(dialog).toHaveAccessibleDescription("This can’t be undone.");
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveFocus();
    expect(action).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(action).not.toHaveBeenCalled();
    expect(trigger).toHaveFocus();
  });

  it("runs the action once when confirmed, then closes", async () => {
    const user = userEvent.setup();
    const action = vi.fn(async () => succeeded("Deleted."));
    renderDelete(action);
    await user.click(screen.getByRole("button", { name: "Delete…" }));
    await user.click(screen.getByRole("button", { name: "Delete entry" }));
    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
