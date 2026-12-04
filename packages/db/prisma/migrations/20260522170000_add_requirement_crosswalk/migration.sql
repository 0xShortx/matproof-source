-- Cross-framework requirement mapping (ISO 42001 ↔ EU AI Act, ISO 27001 ↔
-- ISO 42001, etc.). Org-agnostic — same mapping applies to every org that
-- has both frameworks enabled. Coverage is computed at query time via the
-- crosswalks; no shadow EvidenceLinks are auto-created.

-- CreateEnum
CREATE TYPE "EvidenceInheritance" AS ENUM ('full', 'partial', 'none');

-- CreateTable
CREATE TABLE "RequirementCrosswalk" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('cwlk'::text),
    "sourceRequirementId" TEXT NOT NULL,
    "targetRequirementId" TEXT NOT NULL,
    "evidenceInheritance" "EvidenceInheritance" NOT NULL DEFAULT 'full',
    "rationale" TEXT,
    "curatorNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RequirementCrosswalk_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RequirementCrosswalk_sourceRequirementId_targetRequirementId_key" ON "RequirementCrosswalk"("sourceRequirementId", "targetRequirementId");

-- CreateIndex
CREATE INDEX "RequirementCrosswalk_sourceRequirementId_idx" ON "RequirementCrosswalk"("sourceRequirementId");

-- CreateIndex
CREATE INDEX "RequirementCrosswalk_targetRequirementId_idx" ON "RequirementCrosswalk"("targetRequirementId");

-- AddForeignKey
ALTER TABLE "RequirementCrosswalk" ADD CONSTRAINT "RequirementCrosswalk_sourceRequirementId_fkey" FOREIGN KEY ("sourceRequirementId") REFERENCES "FrameworkEditorRequirement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequirementCrosswalk" ADD CONSTRAINT "RequirementCrosswalk_targetRequirementId_fkey" FOREIGN KEY ("targetRequirementId") REFERENCES "FrameworkEditorRequirement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Seed the curated ISO 42001 ↔ EU AI Act ↔ ISO 27001 crosswalks (7 rows).
-- Mirrors packages/db/prisma/seed/primitives/RequirementCrosswalk.json so
-- fresh dev DBs and live DBs converge to the same reference data. Guarded
-- with WHERE EXISTS so missing requirement seeds skip cleanly instead of
-- breaking the migration.
DO $$
DECLARE
  cw RECORD;
BEGIN
  FOR cw IN
    SELECT * FROM (VALUES
      ('cwlk_iso42001_6_1_2_to_euaia_art9_1',
        'frk_rq_68cc0ff05be924f5d0d58a6f', 'frk_rq_euaia_ch3_art9_1_01',
        'partial',
        'ISO 42001 Clause 6.1.2 (AI risk assessment process) overlaps substantially with EU AI Act Art. 9(1)''s requirement to establish a risk management system for high-risk AI. The AI Act is stricter on lifecycle coverage and explicit risk-identification across the deployment chain — additional evidence is typically required to demonstrate full Art. 9 compliance.',
        'Map to Art. 9(2) and 9(3) for granular risk-identification and evaluation evidence — those are separate crosswalks.'),
      ('cwlk_iso42001_6_1_4_to_euaia_art27_1',
        'frk_rq_68cc1037f2716f51a47b2a2c', 'frk_rq_euaia_art27_1_01',
        'partial',
        'ISO 42001 Clause 6.1.4 (AI system impact assessment) and EU AI Act Art. 27 FRIA both require structured assessment of an AI system''s potential consequences. FRIA is stricter on EU Charter rights enumeration and applies only to specific high-risk deployer categories; an ISO 42001 impact assessment satisfies the methodology but the FRIA''s Charter-rights and human-oversight sections need additional documentation.',
        NULL),
      ('cwlk_iso42001_6_1_4_to_euaia_art27_2',
        'frk_rq_68cc1037f2716f51a47b2a2c', 'frk_rq_euaia_art27_2_02',
        'full',
        'ISO 42001 6.1.4''s requirement to reassess impact upon AI system change directly aligns with Art. 27(2)''s "update FRIA on material changes" obligation. Evidence of the ISO 42001 reassessment process satisfies the Art. 27(2) update requirement.',
        NULL),
      ('cwlk_iso42001_8_4_to_euaia_art10_1',
        'frk_rq_68cc136d293aef7e72dae81a', 'frk_rq_euaia_ch3_art10_1_01',
        'full',
        'ISO 42001 Clause 8.4 (Data for AI systems) and EU AI Act Art. 10(1) (Data governance practices) cover the same operational ground: provenance, quality, relevance, and data preparation. Full data-governance evidence under ISO 42001 satisfies Art. 10(1).',
        NULL),
      ('cwlk_iso42001_9_1_to_euaia_art72',
        'frk_rq_68cc139ce4e9397e774a970b', 'frk_rq_euaia_ch9_art72_1_01',
        'partial',
        'ISO 42001 Clause 9.1 (Monitoring, measurement, analysis and evaluation) provides the general management-system monitoring framework that anchors Art. 72 post-market monitoring. Art. 72 is stricter on incident-driven feedback loops and reporting to market surveillance authorities — additional evidence (incident logs, regulator notifications) is required.',
        NULL),
      ('cwlk_iso27001_a_5_1_to_iso42001_4_4',
        'frk_rq_681ed16583aa68b76c80917a', 'frk_rq_68cc0ecd7ec7814948c7f618',
        'full',
        'ISO 27001 A.5.1 (Policies for information security) establishes the policy framework that ISO 42001 4.4 (AI management system) extends to AI-specific contexts. Approved A.5.1 policy evidence satisfies the AIMS policy foundation requirement.',
        NULL),
      ('cwlk_iso27001_a_8_16_to_euaia_art72',
        'frk_rq_681ed739dc6d14f4ad5d95d2', 'frk_rq_euaia_ch9_art72_1_01',
        'partial',
        'ISO 27001 A.8.16 (Monitoring activities) covers the operational monitoring practices that feed Art. 72 post-market monitoring. AI-specific drift and performance metrics are not in A.8.16''s scope, so additional evidence is required for full Art. 72 coverage.',
        NULL)
    ) AS t(id, source_id, target_id, inheritance, rationale, notes)
  LOOP
    IF EXISTS (SELECT 1 FROM "FrameworkEditorRequirement" WHERE id = cw.source_id)
       AND EXISTS (SELECT 1 FROM "FrameworkEditorRequirement" WHERE id = cw.target_id) THEN
      INSERT INTO "RequirementCrosswalk" (
        "id", "sourceRequirementId", "targetRequirementId",
        "evidenceInheritance", "rationale", "curatorNotes",
        "createdAt", "updatedAt"
      ) VALUES (
        cw.id, cw.source_id, cw.target_id,
        cw.inheritance::"EvidenceInheritance", cw.rationale, cw.notes,
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
      ON CONFLICT ("sourceRequirementId", "targetRequirementId") DO NOTHING;
    ELSE
      RAISE NOTICE 'Skipping crosswalk %: source or target requirement not found', cw.id;
    END IF;
  END LOOP;
END $$;
