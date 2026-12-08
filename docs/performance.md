# Performance report

**Measured:** 2026-12-09, on a production build served locally (`next start`) against the local
database
**Targets:** LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1, on the deployed pages
**Result:** layout shift is zero and the largest paint is part of the first frame on every page
measured. Content pages score 98–99 on desktop. Two things are open: the 3D hero's start-up cost
on the home page, and the phone timings, which a local lab run can't settle. Both are under
[Exceptions](#exceptions-and-open-questions).

These are lab measurements on one development laptop, not field data. They are recorded to show
where the time goes and to catch regressions, not as claims about how fast the site is for
visitors.

## Budgets held by tests

These run on every push (`tests/e2e/performance.spec.ts`). A change that breaks one fails the build.

| Budget                               | Limit                                                             | Measured                                                                  |
| ------------------------------------ | ----------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Script on a first visit, compressed  | 300 KB home; 260 KB directory, case study, contact; 240 KB others | 252 KB home; 217 KB directory, case study, résumé; 211 KB the rest        |
| Stylesheet                           | 30 KB                                                             | 12 KB, one file                                                           |
| Fonts                                | 120 KB                                                            | 73 KB: three self-hosted WOFF2 files, preloaded, `font-display: swap`     |
| Third-party requests on public pages | None                                                              | None: every request goes to the site itself                               |
| Cumulative layout shift              | ≤ 0.1 while loading and scrolling the whole page                  | 0 on home, directory, two case studies, About, Contact; phone and desktop |
| Largest paint                        | Within 100 ms of the first paint                                  | The same frame on home, directory and a case study                        |
| Images                               | Width and height set; served by the image optimiser; a `srcset`   | All of them                                                               |
| 3D code                              | Loaded on the home page and `/universe` only                      | No other route requests it (`hero-scene.spec.ts`, `universe.spec.ts`)     |
| Caching                              | Built files immutable for a year; pages cached and revalidated    | As stated; admin and API responses are never shared-cacheable             |

The script figures include the code Next.js prefetches for the pages a visitor is likely to open
next, so they are what a first visit downloads in total, not what blocks the first paint. More
than half of each is the framework. The home page's figure is without the 3D scene, which adds about
290 KB only on devices that get it ([hero scene notes](hero-scene.md#rendering-budget)).

## Lighthouse

Lighthouse 12, headless Chromium, one run each. Phone runs simulate a mid-range phone on slow 4G
(4× CPU slowdown); desktop runs are unthrottled.

| Page           | Device  | Performance | Accessibility | Best practices | SEO | FCP   | LCP   | Blocking time | CLS |
| -------------- | ------- | ----------- | ------------- | -------------- | --- | ----- | ----- | ------------- | --- |
| Home           | Desktop | 68          | 100           | 100            | 100 | 0.3 s | 0.7 s | 1,530 ms      | 0   |
| Home           | Phone   | 59          | 100           | 100            | 100 | 1.0 s | 3.3 s | 7,470 ms      | 0   |
| Work directory | Desktop | 98          | 100           | 100            | 100 | 0.2 s | 0.8 s | 70 ms         | 0   |
| Work directory | Phone   | 73          | 100           | 100            | 100 | 0.8 s | 3.4 s | 750 ms        | 0   |
| Case study     | Desktop | 99          | 100           | 100            | 100 | 0.3 s | 0.8 s | 70 ms         | 0   |
| Case study     | Phone   | 80          | 100           | 100            | 100 | 1.0 s | 3.3 s | 480 ms        | 0   |

How to read this table:

- **The home page ran with the 3D scene.** Lighthouse's browser reported a real GPU, so the hero
  loaded the scene in both home runs. Almost all of the home page's blocking time is the scene
  starting: three.js compiling, the scene mounting, shaders compiling.
- **The phone LCP is an estimate, and on this setup it is pessimistic.** In every recorded trace the
  largest paint and the first paint are the same frame. Lighthouse then simulates a slow phone, and
  its model counts scripts that had already run before that frame. On a laptop serving itself,
  scripts arrive instantly and all of them had; on a real network most would not have. So 3.3 s is
  an upper bound from this lab, not a measurement of the deployed site.
- **The numbers move between runs.** A run earlier the same day, with the machine busier, scored 7
  to 11 points lower on the phone pages. Only the deployed site, measured by PageSpeed Insights and
  on a phone, gives numbers worth comparing with the targets.

## What was found and fixed

| #   | Finding                                                                                                                                                                                                                                                                                                                   | Fix                                                                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **The home page's headline was counted as painted seconds late.** Its intro faded it in from transparent. A browser doesn't count transparent text, and it only looked again when something else repainted: 5.1 s under a 4× CPU slowdown, though the first paint was at 0.9 s. Visitors saw the text; the metric didn't. | The headline now rises without fading. It is readable, and counted, from the first frame. The other lines still fade.                   |
| 2   | **Case studies arrived behind a placeholder.** The article was in the HTML but hidden, and a script swapped it in for a "Loading case study…" skeleton. Under throttling that put the largest paint about 1.5 s after the first, and with JavaScript off the article never appeared.                                      | The case-study page renders the article straight into its HTML. Each published case study is prerendered, so nothing waits on a script. |
| 3   | No test held any of this in place.                                                                                                                                                                                                                                                                                        | The budgets above.                                                                                                                      |

## Exceptions and open questions

1. **The 3D hero's start-up cost.** On a device that gets the scene, the home page shows about
   1.5 s of blocking time while it starts on this laptop, and several times that under phone
   throttling. It starts after the text, links and poster are on screen and the browser has gone
   idle, so it delays nothing a visitor reads, but taps and scrolls during that window respond
   late. Phones from 381 to 767 px wide get the lightest tier of the scene; narrower screens,
   data-saving mode, and devices with little memory or no GPU get the static poster. Whether a mid-range phone
   should get the scene at all is a product decision, and a real phone is the way to make it.
2. **Phone LCP against the 2.5 s target.** Not shown to be met, not shown to be missed. See the
   note on the estimate above.
3. **INP.** It is a field metric: it needs real interactions. Blocking time is its lab stand-in,
   and it is low on the content pages and high on the home page for the reason in point 1.

## Still to measure

These need the deployed site or a device, and have not been done:

- PageSpeed Insights on the production address for the home page, the directory and one case
  study, phone and desktop. Record the numbers here.
- The home page and `/universe` on a real mid-range Android phone: does the scene start smoothly,
  does the page respond while it does, and does the frame rate hold.
- Field data (Core Web Vitals from real visits), once there are enough of them to report.

## How the pages are kept light

- **Prerendered HTML.** Public pages are built ahead of time and served from cache; content
  changes in the admin expire the affected pages by tag.
- **Server components by default.** Only interactive parts ship code: the navigation, the
  directory's filters, the contact form, the hero's enhancement and the universe.
- **The 3D scenes are lazy and optional.** They load after the page is usable, only on the two
  routes that have them, and only on devices that can run them.
- **Images** go through the optimiser (AVIF or WebP, sized to the screen) and reserve their space.
- **Fonts** are self-hosted and preloaded, with fallbacks matched in size so the swap moves nothing.
- **No third parties.** No analytics, tag managers, embeds or web fonts from other origins.

One known saving is not taken: the contact form validates with the same schema library as the
server, which adds about 30 KB to that page's script. It keeps the two sets of rules identical.
