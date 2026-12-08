# SEO and sharing checklist

**Checked:** 2026-12-09, on a production build served locally
**Result:** every item below passes. Two items can only be confirmed on the live address and are
listed at the end.

The checks read the HTML exactly as it is served, without running scripts, because that is what a
crawler or a link preview gets first. They are in `tests/e2e/seo.spec.ts` and run on every push.

## Checklist

| Item                                   | What is true                                                                                                                                                                                                                            | Checked by                                   |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| A unique title on every page           | The 11 indexable pages (home, Work, About, Résumé, Contact, Privacy and the five case studies) each have their own title, in the form "Page · Taufeeq Ahmad"                                                                            | `seo.spec.ts`                                |
| A unique description on every page     | Each has its own description. A case study's is its tagline; the site's default comes from Settings and can be edited without a deploy                                                                                                  | `seo.spec.ts`                                |
| One `h1`, and a page language          | One `h1` per page; `<html lang="en">`                                                                                                                                                                                                   | `seo.spec.ts`                                |
| Canonical address                      | Every indexable page names its own address as canonical, built from the site's own address ([`lib/site-url.ts`](../lib/site-url.ts)); a filtered directory view (`/projects?q=…`) points at `/projects`                                 | `seo.spec.ts`                                |
| Open Graph and Twitter tags            | `og:title`, `og:description`, `og:url`, `og:image` and `twitter:card = summary_large_image` on every indexable page                                                                                                                     | `seo.spec.ts`                                |
| Social cards                           | A 1200 × 630 PNG for the site, and one for each published case study with its title, category and tagline. Each loads and has the stated size                                                                                           | `seo.spec.ts`                                |
| Sitemap                                | `/sitemap.xml` lists the 11 indexable pages (and the Systems Universe once it is switched on) and nothing else: no drafts, no admin, no utility pages. Every address in it answers 200 and names itself as canonical                    | `seo.spec.ts`, `public-site.spec.ts`         |
| Robots                                 | `/robots.txt` allows everything except `/admin` and points at the sitemap                                                                                                                                                               | `seo.spec.ts`                                |
| Pages kept out of search               | `noindex` on the admin area (header and meta tag), the form's "sent" and "not sent" pages, every 404, and the Systems Universe while it is switched off in Settings                                                                     | `seo.spec.ts`, `admin-auth.spec.ts`          |
| Real 404s                              | An unknown address, a draft's address and a hidden page answer with status 404, not a 200 page that says "not found"                                                                                                                    | `public-site.spec.ts`                        |
| Structured data, with nothing invented | The home page describes a `Person` (name, description, profile links, education); no employer and no job title are claimed. A case study describes itself as a `CreativeWork` by that person, with a breadcrumb. No ratings, no reviews | `seo.spec.ts`, `seo.test.ts`                 |
| Content in the HTML                    | Headings, body text, project lists and links are in the served HTML on every page, case studies included; nothing needs a script to appear                                                                                              | `public-site.spec.ts`, `hero-scene.spec.ts`  |
| Readable addresses                     | `/projects/emma`, `/about`, `/resume`; slugs are lowercase words and hyphens, enforced by the database                                                                                                                                  | Database suite `02_content_rules`            |
| Images                                 | Every content image has alt text (required by the database), width and height, and responsive sources                                                                                                                                   | `public-site.spec.ts`, `performance.spec.ts` |
| Lighthouse SEO                         | 100 on home, the directory and a case study, phone and desktop                                                                                                                                                                          | [Performance report](performance.md)         |

## Where each piece lives

| Piece                       | File                                                                                          |
| --------------------------- | --------------------------------------------------------------------------------------------- |
| Titles, descriptions, cards | `pageMetadata()` in [`lib/seo.ts`](../lib/seo.ts), called from each page's `generateMetadata` |
| Structured data             | `personJsonLd()` and `caseStudyJsonLd()` in `lib/seo.ts`                                      |
| Sitemap and robots          | [`app/sitemap.ts`](../app/sitemap.ts), [`app/robots.ts`](../app/robots.ts)                    |
| Social card images          | `app/opengraph-image.tsx` and `app/(public)/projects/[slug]/opengraph-image.tsx`              |
| The default description     | Admin → Settings → Search description                                                         |

## To confirm on the live address

1. **The site's address is the production address.** Canonical links, the sitemap and the
   social-card addresses are built from `NEXT_PUBLIC_SITE_URL`, or from the production domain Vercel
   reports when that is unset. `pnpm check:live https://<address>` compares every one of them with
   the address it was given. A preview deployment uses its own address and sends
   `X-Robots-Tag: noindex` on every response.
2. **A real link preview.** Paste the home page and one case study into LinkedIn's Post Inspector
   (and one chat app) and look at the card. The image and tags are tested; how each service crops
   and caches them is not.

After launch, submit the sitemap in Google Search Console and Bing Webmaster Tools.
