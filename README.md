# AlmiSpanish

AI-powered **Spanish exam practice** — DELE · CCSE — a **separate** product
in the AlmiWorld family, on its own subdomain **almispanish.almiworld.com**.

Forked from AlmiFrench's app chassis (auth, billing, AI cost ledger). The practice
layer is an item-bank: a single `SpanishItem ↔ SpanishAttempt` pair carries every
task type via a typed `payload` Json (`src/lib/spanish`). Four skills at six CEFR
levels (A1–C2): **Comprensión auditiva** (Listening) + **Comprensión de lectura**
(Reading) are auto-marked and free; **Expresión escrita** (Writing) + **Expresión
oral** (Speaking) are AI-graded (Claude Sonnet, plus Whisper for speaking) and Pro.

## Three honest scoring engines — never one exam's scale reused on another

- **DELE** (`engines/dele.ts`) — APTO / NO APTO. A1–C1: each prueba /25, two groups of 50:
  Grupo 1 = Comprensión de lectura + Expresión e interacción escritas, Grupo 2 = Comprensión
  auditiva + Expresión e interacción orales; APTO needs **≥30/50 in each group** (the Instituto
  Cervantes guides have no 25% skill rule and no 60/100 total rule). C2: three papers, ≥20 in
  each, no groups. Lifetime diploma.
- **SIELE** — **information only** (`/which-spanish-test`): AlmiSpanish has **no SIELE practice**
  and offers no SIELE score (RR-425 G6(d)); `engines/siele.ts` is not reachable from any page.
- **CCSE** (`engines/ccse.ts`) — a **civic-knowledge** test, not CEFR. 25 questions
  from the official 300-pool, **pass 15/25**. Paired with DELE A2 for nationality.

## Doctrine

Scores are practice **estimates** on each exam's real scale, shown honestly (DELE's
APTO/NO APTO + group breakdown, CCSE's
correct/25) — **never a fabricated overall**. All content is original and
**pan-Hispanic** — never copied from Instituto Cervantes / Universidad de Salamanca.
CCSE civic facts match the official curriculum exactly.
Admission, registration or naturalisation is not a visa — confirm with the Spanish
consulate, registro civil, or your university. 25% of AlmiWorld income supports the
Shamool Foundation. Free for 48 hours from sign-up, no card, then $12/month; objective tasks free, AI feedback paid.

## CCSE annual maintenance (standing doctrine)

The CCSE question pool and manual are published by the **Instituto Cervantes** (not
the Ministry of the Interior); the *Manual CCSE 2026* governs all 2026 sittings. Our
practice bank is **original** questions covering the same public civic facts —
reproducing no official question — and is **actualizado al temario CCSE 2026**. Every
CCSE item carries `payload.tarea` (1–5), `referenceYear`, `sourceRef` (the primary
official source verifying the answer), and `timeSensitive`.

Instituto Cervantes renews ~25% of the pool each year (new manual ~December). **Every
January:** re-verify all `timeSensitive: true` items against current official sources,
review the new manual's fact inventory for added/removed topics, bump `referenceYear`,
and re-seed changed items. Site copy must always state which curriculum year the bank
covers.

## Scripts

`npm run validate:seed` — validate every seed payload. `npm run seed:a1 … seed:c2`,
`npm run seed:ccse`, `npm run seed:batch1`, `npm run seed:batch2`, `npm run seed:batch3`
(exam-specific Writing+Speaking / full CCSE 2026 curriculum), `npm run seed:append`
(idempotent aggregate) — need `DATABASE_URL`.
