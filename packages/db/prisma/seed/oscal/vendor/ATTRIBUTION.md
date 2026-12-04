# Vendored OSCAL content — attribution

All files below are verbatim, unmodified copies from the BSI's
**Stand-der-Technik-Bibliothek**: <https://github.com/BSI-Bund/Stand-der-Technik-Bibliothek>

**Pinned commit:** `12abb438fcdb4f4b63fb3e751e89d7c526e647b5` (2026-07-17)
**Retrieved:** 2026-07-27 (catalogs), 2026-07-28 (mapping) — every file verified
byte-identical to that commit by sha256 against `raw.githubusercontent.com`.
**License:** [Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/)
**Publisher:** Bundesamt für Sicherheit in der Informationstechnik (BSI), Germany

The repository has **no releases, no tags and no changelog**, so the pinned
commit sha and each catalog's `metadata.last-modified` are the only version
signals that exist.

## Grundschutz++-catalog.json

**Title:** Anwenderkatalog Grundschutz++
**Path in source:** `Anwenderkataloge/Grundschutz++/Grundschutz++-catalog.json`
**OSCAL version:** 1.1.3
**`metadata.last-modified`:** `2026-07-16T05:12:00.550662665Z`

999 controls across 20 top-level groups (Themen) and 139 leaf groups
(Praktiken). It is a *resolved profile* over BSI's own Quellkataloge —
Methodik-Grundschutz++ (95 controls) + Stand-der-Technik-Kernel-G0 (900) + 4
RISK controls.

### Status — read this before quoting Grundschutz++ anywhere

BSI labels the repository a **Beta** and is still in its pilot phase.

- BSI says Grundschutz++ **replaces** ("löst ab") the IT-Grundschutz-Kompendium,
  but has published **no date** on which the Kompendium stops being valid and
  **no date** on which Grundschutz++ becomes binding. Edition 2023 explicitly
  remains applicable through a transition period of undeclared length. The
  "2028" figure in circulation is BSI's own *development* deadline for finishing
  Grundschutz++, not a migration deadline for anyone else.
- Certification per Grundschutz++ is available from **2027-01-01**.
- It is mandatory only for the Bundesverwaltung and public-law federal IT
  service providers (§ 44 in conjunction with § 29 Abs. 1 BSIG). § 30 BSIG
  prescribes no framework, so it is **not** a NIS2 obligation for companies.
- The 95 **methodology** controls (Themen `GC`, `PERF`, `STM`, `UMS`, `VRB`)
  have been renumbered near-wholesale three times in 2026 — 90 % / 76 % / 90 %
  of ids — most recently on 2026-06-30. Treat them as draft. The 900 Kernel
  controls have moved 9.9 % in six months, and only additively.

## Lieferkettensicherheit-catalog.json

**Title:** Supply Chain Security
**Path in source:** `Anwenderkataloge/Lieferkettensicherheit/Lieferkettensicherheit-catalog.json`
**OSCAL version:** 1.1.3
**`metadata.last-modified`:** `2026-07-16T05:11:45.726396837Z`

145 controls (83 top-level) across 7 groups — a BSI-published view over the
same requirements, for § 30 Abs. 2 Nr. 4 BSIG. **All 145 ids already exist in
Grundschutz++, with identical statement prose**, which is why matproof ships it
as a tag over Grundschutz++ rather than as a second framework. It also serves as
the parser's small fixture, and that subset property is asserted as an invariant
in `packages/oscal/src/__tests__/grundschutz-catalog.test.ts`.

## ISO27001-AnnexA-to-GS++-mapping.json

**Title:** ISO/IEC 27001:2022 Annex A to GS++ Mapping
**Path in source:** `Mappings/ISO-27001-zu-GSpp/ISO27001-AnnexA-to-GS++-mapping.json`
**OSCAL model:** `mapping-collection`
**OSCAL version:** 1.2.2 (declared)
**`metadata.version`:** `1.0.1-qa`
**`metadata.last-modified`:** `2026-05-27T00:00:00+02:00`
**sha256:** `c7d3df85d415d3f7646663485b18ec8edf68582433b932973cb4aeefa9ca3919`

96 map entries across two blocks — 13 into Methodik-Grundschutz++, 83 into
Stand-der-Technik-Kernel — covering all 93 ISO 27001:2022 Annex A controls and
naming 299 distinct Grundschutz++ controls.

### Status — read this before quoting the crosswalk anywhere

- **It is a human-authored semantic mapping, and BSI says so.** The file's own
  `provenance` block records `method: "human"`, `matching-rationale: "semantic"`
  and a QA review on 2026-05-27 that *"adjusted four overly broad target
  assignments, added five more precise target controls, and weakened two
  relationship classifications."* It is BSI's editorial judgement, published by
  BSI — not a mechanical derivation.
- **Relationship direction is the whole meaning.** Sources are ISO controls,
  targets are Grundschutz++ controls, so `subset-of` reads "the ISO control is a
  subset of what Grundschutz++ demands" — relevant evidence, requirement still
  open. 262 of the 299 targets are `subset-of`; only 27 are `equivalent-to`.
  Collapsing that into one coverage percentage overstates a customer's position
  by roughly ten to one.
- **It is dated 2026-05-27, older than the 2026-07-16 catalogs.** BSI renumbered
  the methodology controls on 2026-06-30 and has not reissued the crosswalk, so
  22 of its target ids no longer exist — 15 of them in `GC` and `PERF`. They are
  named in the dated allowlist in `../transform-crosswalk.ts`; a 23rd breaks the
  build.
- The file declares oscal-version 1.2.2 but carries a `provenance` field the
  NIST 1.2.2 `mapping-collection` schema does not define, which is why
  `packages/oscal`'s mapping parser is deliberately lenient about unknown keys.

`ITGS-to-GS++-mapping.json` from the same directory is **not vendored**: it
addresses IT-Grundschutz 2023 at sub-Anforderung granularity (`NET.1.1.A2-UA.4`)
and matproof does not model the 2023 Kompendium as a framework, so there is
nothing for `RequirementCrosswalk.sourceRequirementId` to point at.

## Why this is vendored rather than fetched

The catalogs are moving artifacts, and BSI warns that content URLs in the
repository may still change. Committing the snapshot means the transform is
reproducible, tests run offline against real content, and a BSI update lands as
a reviewable diff rather than silently changing what customers see — including
their gap numbers. Re-pull with
`packages/db/prisma/seed/oscal/refresh-oscal-catalog.ts`.

## Obligations

CC BY-SA 4.0 requires attribution and carries a ShareAlike term on adapted
material. Serving the content through a hosted application is not distribution,
so ShareAlike does not reach matproof's own source. Two things it does require:

1. **Attribution wherever catalog text is shown to a user.** The framework
   detail surface must credit the BSI and name the licence.
2. **A legal read before any export ships catalog text to customers.** Handing a
   customer a file containing this text is closer to distribution than rendering
   it in a UI.

Do not edit these files by hand. They are verbatim third-party artifacts; all
matproof-side shaping happens in `../transform-gspp.ts` and
`../transform-crosswalk.ts`.
