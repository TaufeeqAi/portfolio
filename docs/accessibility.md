# Accessibility report

**Checked:** 2026-12-09 · **Target:** WCAG 2.2, levels A and AA
**Result:** no automated failures on any public or admin page; the visitor's and the owner's core
tasks can be done by keyboard alone. Five defects were found and fixed. Four checks still need a
person and are listed at the end.

Automated rules find only a part of what matters, so this report says which checks a tool made,
which a scripted keyboard made, and which nobody has made yet.

## What was checked, and how

| Check                              | How                                                                                                                                                                                                                                                                                          | Result                                        |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Automated rules, public pages      | axe-core, WCAG 2.0–2.2 A and AA rules, on 13 pages (home, the directory, three case studies, About, Résumé, Contact, the "not sent" page, Privacy, the Systems Universe, the 404 page, the admin sign-in), at desktop and phone size, with reduced motion on so nothing is measured mid-fade | No violations                                 |
| Automated rules, page states       | The same rules on the directory filtered and empty, a case study with its stage list open, the contact form showing its errors, the universe with a system unfolded and a stage selected, and the open mobile menu                                                                           | No violations                                 |
| Automated rules, admin             | The same rules on all 14 admin pages and a draft's private preview, signed in                                                                                                                                                                                                                | No violations                                 |
| Lighthouse accessibility           | Home, the directory and a case study, phone and desktop                                                                                                                                                                                                                                      | 100 on all six                                |
| Keyboard, visitor                  | Scripted with Tab, Enter, Space and typing only: home → a case study → the résumé; search, filter and open a case study; write and send a message; an empty form's error summary; the hero constellation; every system and stage of the universe, on to the case study, back and out         | All complete                                  |
| Keyboard, owner                    | Add, edit and delete an entry by keyboard alone, the delete dialog included                                                                                                                                                                                                                  | Completes                                     |
| Focus visible                      | Every tab stop on 9 public pages and 14 admin pages is walked; each must draw a focus ring                                                                                                                                                                                                   | Every stop has one                            |
| Focus not covered (2.4.11)         | At each of those stops, the control must not be entirely hidden behind something else                                                                                                                                                                                                        | None is, after the fix below                  |
| Without JavaScript                 | Home, case studies, the universe, the contact form and the motion all tested with scripts off                                                                                                                                                                                                | Content complete; the form posts and confirms |
| Without WebGL, with reduced motion | The hero and the universe with WebGL off; every animated part with reduced motion on                                                                                                                                                                                                         | The static versions carry the same content    |
| Narrow screens                     | Every public page at 360 px wide; admin pages at 768 px: nothing may stick out past the screen                                                                                                                                                                                               | Nothing does                                  |

The tests are in `tests/e2e/accessibility.spec.ts`, `keyboard.spec.ts`, `admin-cms.spec.ts`,
`hero-scene.spec.ts`, `universe.spec.ts`, `motion.spec.ts` and `contact.spec.ts`
([testing notes](testing.md)).

## Defects found and fixed

| #   | Where                                                         | Defect                                                                                                                                           | Criterion                           | Fix                                                                                                       |
| --- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 1   | Privacy page                                                  | Links inside paragraphs differed from the text by colour only                                                                                    | 1.4.1 Use of Color                  | Underlined                                                                                                |
| 2   | Admin: dashboard, projects, experience, media, inbox, profile | The same: links inside sentences marked by colour only                                                                                           | 1.4.1 Use of Color                  | Underlined                                                                                                |
| 3   | Admin: project editor                                         | The save bar pinned to the bottom of the screen covered the field that had just received focus; checkboxes ended up completely behind it         | 2.4.11 Focus Not Obscured (Minimum) | The page keeps a margin above the bar when it scrolls a focused field into view (`scroll-padding-bottom`) |
| 4   | Admin: date fields                                            | The calendar button inside a date field is a tab stop of its own, and the site's focus ring didn't apply to it                                   | 2.4.7 Focus Visible                 | An explicit ring for that button                                                                          |
| 5   | Case studies                                                  | With JavaScript off, the page showed only a "Loading case study…" placeholder: the article was in the HTML but hidden until a script revealed it | Robustness; content availability    | The article is now part of the page's own HTML ([performance report](performance.md))                     |

Defects 3 and 4 were found by the tab-stop walk, 1 and 2 by axe-core, and 5 while measuring page
speed. None was visible in an ordinary mouse-and-screen review.

## How the plan's eight points are met

| Point                                 | How                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Headings and landmarks                | One `h1` per page, no skipped heading level, no empty heading, one `main`, and a name on every navigation region: read from each of the 13 public pages by a test. `header`, `nav` (named "Primary", "Mobile", "Breadcrumb", "On this page"), `main`, `footer`; a skip link that is the first tab stop on every page |
| Keyboard through every control        | The scripted journeys above; every control is a native link, button, input, select, `details` or `dialog`, so none needs a pointer                                                                                                                                                                                   |
| Visible focus                         | One global ring (2 px, offset 3 px, in the lightest accent) on everything that takes focus; cards draw it around the whole card                                                                                                                                                                                      |
| Labels, instructions and errors       | Every field has a visible label; hints and errors are tied to it with `aria-describedby`; a failed submit moves focus to a summary that links to each field (contact) or to the first invalid field (admin); errors are text, not colour                                                                             |
| Contrast                              | axe `color-contrast` passes on every page. Primary text is 18:1 on the background and muted text 8.8:1; the faintest text style is 5.6:1 there and 5.1:1 on a card                                                                                                                                                   |
| A screen-reader equivalent for the 3D | The 3D canvases are decorative to assistive technology. Beside the hero there is a list, "Systems in the constellation", with a link to each case study. In the universe, every system and stage is a button in the panel, the selected stage is described in text, and each pipeline has a labelled diagram         |
| Reduced motion                        | One global rule removes every animation and transition; the scenes hold still; nothing is held back waiting for a reveal                                                                                                                                                                                             |
| Nothing by colour or hover alone      | Links in text are underlined; status is always a word; whatever hover shows (a constellation preview, a card's raised state) keyboard focus shows too; touch screens get the same content without hover                                                                                                              |

## Still to check by hand

These need a person and have not been done:

1. **A screen reader.** Listen to the home page, a case study, the contact form (with its errors)
   and the universe panel with NVDA or VoiceOver, and with TalkBack on a phone. The names, roles,
   states and focus order they read are tested; whether the result is pleasant to listen to is not.
2. **200% and 400% zoom**, and text spacing overrides (1.4.4, 1.4.10, 1.4.12). The layout is
   fluid and tested down to 360 px wide, which is the same reflow as 400% zoom on a desktop, but
   nobody has looked at it zoomed.
3. **The 3D scenes with a real GPU.** Automated runs draw WebGL in software. Text never lives in
   the canvas, so contrast doesn't depend on it, but the look of labels over the moving scene was
   judged by eye on one machine.
4. **Firefox and Safari.** The automated checks run in Chromium only.

## Known limits

- The admin area is built for 768 px and wider. On a phone it works but is cramped.
- The calendar button's focus ring and the date picker itself are drawn by the browser, so they
  look different in each browser.
