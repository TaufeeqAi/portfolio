# Product Brief — Taufeeq Ahmad Portfolio

**Status:** Draft for sign-off (Phase 0)
**Owner:** Taufeeq Ahmad
**Related:** [master-implementation-plan.md](master-implementation-plan.md) · [decisions.md](internal/decisions.md) (internal) · [claims-ledger.md](internal/claims-ledger.md) (internal) · [content-inventory.md](internal/content-inventory.md) (internal)

---

## 1. Purpose

A recruiter-first personal portfolio that proves AI-engineering capability through inspectable project evidence, with a memorable 3D "AI Systems Universe" as its visual signature.

## 2. Audience

| Audience                    | What they need in < 90 seconds               | What they need in 10 minutes                                          |
| --------------------------- | -------------------------------------------- | --------------------------------------------------------------------- |
| Recruiters                  | Role, location/availability, résumé, contact | —                                                                     |
| Engineering hiring managers | Which systems were built, with what stack    | One deep case study: architecture, decisions, evaluation, limitations |
| Technical collaborators     | GitHub, areas of interest                    | Repository links, design rationale                                    |

## 3. Positioning

**Headline role:** AI Engineer · Agentic AI · Full-Stack AI Developer

**Key message:** I build complete AI systems — voice pipelines, retrieval, multi-agent orchestration and the backend infrastructure around them — and I can explain how they work, how they were evaluated, and where they fall short.

**Tone:** technically confident, not boastful. Clear, direct copy. No inflated claims.

## 4. Primary actions (in priority order)

1. Explore selected work → open a case study.
2. Download résumé.
3. Visit GitHub / LinkedIn.
4. Send a message.
5. (Optional, opt-in) Enter the Systems Universe.

## 5. Launch content

- Five flagship case studies (decision D8): Agent Compute Fabric, EMMA, KoyalAI, Iris, Multi-Agentic PDF RAG — wording per the claims ledger; no performance metrics at launch (D9).
- About: B.Tech Data Science, Maharishi University of Information Technology (2019–2023); engineering interests; working approach.
- Technical focus: four capability groups, no proficiency percentages.
- Résumé PDF (corrected version — see claims ledger for wording fixes).
- Contact: email, GitHub, LinkedIn, contact form.

**Hidden at launch:** Experience timeline (no employment entries yet), Publications/Research. Technical writing (e.g. _Mathematics for AI Research_) is a candidate module pending triage.

## 6. Exclusions

No AI chatbot, RAG, embeddings, LLM inference, or separate backend in the portfolio itself. No invented employment, publications, production adoption, or unverified metrics.

## 7. Constraints

- **Budget:** free tiers only (Vercel Hobby, Supabase Free). No credit-card-dependent services.
- **Stack:** Next.js App Router, TypeScript strict, Tailwind, shadcn/ui, R3F, GSAP, Supabase.
- **Operations:** one web app + one Supabase project. Supabase free projects pause after inactivity — monitor and keep exports.

## 8. Success criteria

- A first-time visitor can identify the role, open a case study, download the résumé, and find contact details without interacting with 3D.
- Every published metric traces to evidence in the claims ledger.
- The owner can add or edit a project entirely through the admin portal.
- Works at 360 px width, keyboard-only, reduced motion, and without WebGL.
- Core Web Vitals targets on deployed pages: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1.

## 9. Deployment target

Vercel (Hobby) + Supabase (Free). Domain: `<TBD — vercel.app subdomain until a custom domain is chosen>`.
