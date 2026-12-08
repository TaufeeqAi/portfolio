# Motion

How the site moves, and the rules that keep that optional. The design spec (§10) sets the
principles: fast feedback for the interface, slower reveals for the scene, opacity and transforms
only, and no content that depends on animation to be seen. Every motion has a reduced-motion
alternative, and the site works the same without JavaScript.

## Tokens

Defined once in [`app/globals.css`](../app/globals.css) and used by CSS, GSAP and the 3D scenes
alike:

| Token               | Value                        | Used for                                           |
| ------------------- | ---------------------------- | -------------------------------------------------- |
| `--motion-quick`    | 160 ms                       | Button and link colour, the admin dialog           |
| `--motion-standard` | 260 ms                       | Card surfaces, the mobile menu, toasts, highlights |
| `--motion-reveal`   | 650 ms                       | Each part of the hero intro, the section reveals   |
| `--motion-scene`    | 1.1 s                        | The light behind the constellation                 |
| `--motion-settle`   | 650 ms                       | The hero camera returning to rest                  |
| `--ease-standard`   | `cubic-bezier(0.2, 0, 0, 1)` | Everything in CSS; GSAP uses `power3.out`          |

## What moves

| Where                | What happens                                                                                                                                                                                                                                                                                                                                                             | With reduced motion                         | Driven by                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------- | ------------------------------------------------------------------ |
| Hero intro (home)    | The text rises into place a line at a time, 70 ms apart; the headline moves without fading, so the page's largest text is readable (and measured as painted) from the first frame. Alongside it the light fades in, the core grows, the connectors draw outwards and the nodes appear in a short stagger; the project list and preview panel follow. About 1.4 s in all. | Everything is in place from the first paint | CSS, timed by [`lib/motion.ts`](../lib/motion.ts)                  |
| Hero 3D scene        | Fades in over the poster, then pulses leave the core. Idle motion and pointer parallax. A project previewed from the keyboard draws the camera a little towards its node, as pointing at it does. The scene fades and shrinks as the hero scrolls away.                                                                                                                  | Holds still; highlights change instantly    | GSAP and the scene's frame loop ([notes](hero-scene.md))           |
| Home sections        | Below the hero, each heading, card and group fades up 24 px as it comes into view; items that arrive together follow 80 ms apart, in reading order.                                                                                                                                                                                                                      | Nothing is held back                        | GSAP ScrollTrigger ([`reveal.ts`](../components/motion/reveal.ts)) |
| Project cards        | Hover and keyboard focus raise the surface, tint the edge, lift the card 2 px and ease its visual 3% larger; the arrow nudges forward.                                                                                                                                                                                                                                   | Colours only                                | CSS                                                                |
| Buttons              | Colour on hover; a slight press (98%) when clicked.                                                                                                                                                                                                                                                                                                                      | Colour only                                 | CSS                                                                |
| Mobile menu          | The panel fades down into place as it opens; it is usable from the first frame, and closes at once.                                                                                                                                                                                                                                                                      | Opens at once                               | CSS (`@starting-style`)                                            |
| Admin dialog, toasts | The confirm dialog settles in over 160 ms and closes at once; toasts slide up as they appear. Nothing else in the admin moves.                                                                                                                                                                                                                                           | Appear at once                              | CSS (`@starting-style`)                                            |
| Systems Universe     | Camera flights between systems, the pipeline unfolding, packets along its paths.                                                                                                                                                                                                                                                                                         | Cuts with a short crossfade; static paths   | GSAP and the scene's frame loop ([notes](universe.md))             |

Changing page stays instant: there are no page transitions, so following a link never waits for an
animation.

## The rules

- **Nothing is hidden in the HTML.** The intro is CSS on server-rendered text: it starts with the
  first paint and finishes without JavaScript. A reveal holds an item back only after GSAP has
  loaded, only while the item is still entirely below the fold, and only until it is about to be
  seen. An item that takes keyboard focus first shows at once, a jump to the end of the page shows
  everything it passed, and print shows everything.
- **Reduced motion is respected everywhere.** A global rule cuts every CSS animation and transition
  to an instant change (delays included). The intro's rules exist only when motion is allowed, the
  cards lift only then, the reveals run inside `gsap.matchMedia()` (so turning reduced motion on
  part-way through shows whatever was waiting), and both 3D scenes read the same media query.
- **Opacity and transforms only.** Nothing animates width, height, position or margins; the cards
  lift with `translate`. The layout-shift test keeps the page's cumulative shift under 0.01 through
  the intro and every reveal.
- **Scroll stays native.** No smooth-scroll library, no pinning, no scroll hijacking. ScrollTrigger
  is used in two places only: the hero scene's scroll exit and the home page's reveals.
- **One owner per property.** CSS owns the intro and the hover states; GSAP owns the reveals and the
  scenes' progress values; the 3D frame loop applies those values. No property is written by two
  systems.
- **The admin stays quick.** Only the dialog and the toasts move, briefly, so a change of state is
  easy to follow.

## Cleanup and navigation

With Cache Components, Next.js keeps up to three visited pages mounted but hidden (React
`<Activity>`): it cleans up their effects when they are hidden and runs them again when they show.
So:

- the reveals are set up in an effect and removed in its cleanup. `gsap.matchMedia().revert()` kills
  every trigger and removes every inline style, which leaves the items exactly as the server
  rendered them. Items already shown are remembered, so coming back never hides them again, and
  setting up again never doubles the triggers;
- the hero's scroll exit uses `useGSAP`, whose context is reverted on cleanup, and the universe kills
  its timelines when it unmounts;
- a hidden page restarts its CSS animations when it shows again, so the intro's scope switches from
  `play` to `done` once the intro has had time to finish (`components/motion/intro-scope.tsx`);
- GSAP and ScrollTrigger for the reveals load with a dynamic import when the page is idle. No other
  page downloads them, and on the home page they share a chunk with the 3D scene.

## Testing

- [`tests/unit/motion.test.ts`](../tests/unit/motion.test.ts): the intro's timetable, where the
  camera aims for a previewed node, and the reveal lifecycle with real GSAP in jsdom: what is held
  back, complete cleanup, no doubled triggers when a page shows again, keyboard focus, and reduced
  motion from the start and switched on mid-visit.
- [`tests/e2e/motion.spec.ts`](../tests/e2e/motion.spec.ts), on a production build at desktop and
  phone sizes: the intro plays once and doesn't replay after a trip to another page; sections come
  in as they're reached and none is left behind, including after a jump to the end and after a case
  study and back; keyboard focus shows a held-back card at once; cards answer hover and focus; the
  cumulative layout shift stays under 0.01; nothing moves with reduced motion; everything is
  visible without JavaScript.
- Focus during motion: [`public-site.spec.ts`](../tests/e2e/public-site.spec.ts) covers the mobile
  menu, [`admin-cms.spec.ts`](../tests/e2e/admin-cms.spec.ts) the confirm dialog, and the hero and
  universe specs their scenes.

To see the reduced-motion version by hand in Chrome: DevTools → Rendering → "Emulate CSS
prefers-reduced-motion". To see the page without JavaScript: DevTools → Settings → Debugger →
"Disable JavaScript".
