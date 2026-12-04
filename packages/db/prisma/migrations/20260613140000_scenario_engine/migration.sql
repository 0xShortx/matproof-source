-- Scenarios / ATT&CK engine (DORA Art. 25 scenario-based testing).
-- Adds run_kind/scenario_template_id to runs, the scenario catalog, and
-- per-technique results (compact summary mirrored from Sentinel). Seeds the
-- 5 finance-tuned platform scenarios. See
-- docs/enterprise-dora-pentest-2026-06/scenarios-engine-spec.md.

ALTER TABLE "security_penetration_test_runs" ADD COLUMN "run_kind" TEXT NOT NULL DEFAULT 'pentest';
ALTER TABLE "security_penetration_test_runs" ADD COLUMN "scenario_template_id" TEXT;

CREATE TABLE "scenario_templates" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('scn'::text),
    "organization_id" TEXT,
    "name" TEXT NOT NULL,
    "threat_actor" TEXT NOT NULL,
    "objective" TEXT NOT NULL,
    "attack_tactics" TEXT[],
    "attack_techniques" TEXT[],
    "tier" TEXT,
    "description" TEXT,
    "est_duration_min" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "scenario_templates_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "scenario_templates_organization_id_idx" ON "scenario_templates"("organization_id");

CREATE TABLE "scenario_technique_results" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('str'::text),
    "test_run_id" TEXT NOT NULL,
    "tactic_id" TEXT NOT NULL,
    "technique_id" TEXT NOT NULL,
    "technique_name" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "evidence" JSONB,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "scenario_technique_results_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "scenario_technique_results_test_run_id_technique_id_key" ON "scenario_technique_results"("test_run_id", "technique_id");
CREATE INDEX "scenario_technique_results_test_run_id_idx" ON "scenario_technique_results"("test_run_id");
ALTER TABLE "scenario_technique_results" ADD CONSTRAINT "scenario_technique_results_test_run_id_fkey" FOREIGN KEY ("test_run_id") REFERENCES "security_penetration_test_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Seed: 5 finance-tuned platform scenarios (organization_id = NULL).
INSERT INTO "scenario_templates" ("name","threat_actor","objective","attack_tactics","attack_techniques","tier","description","est_duration_min","updated_at") VALUES
('Ransomware intrusion','Ransomware affiliate (FIN-style)','Gain a foothold and reach systems an operator would encrypt for extortion',ARRAY['TA0001','TA0002','TA0003','TA0004','TA0008','TA0040'],ARRAY['T1190','T1078','T1059','T1547','T1068','T1021','T1486'],'red_team','Emulates a ransomware affiliate kill-chain: initial access, execution, persistence, privilege escalation, lateral movement, toward impact — non-destructive (no actual encryption).',120,CURRENT_TIMESTAMP),
('Financial-sector APT / data exfiltration','APT (state-aligned, financial sector)','Reach and stage sensitive financial/customer data for exfiltration',ARRAY['TA0001','TA0006','TA0007','TA0008','TA0009','TA0010'],ARRAY['T1190','T1078','T1110','T1083','T1021','T1005','T1041'],'full_tiber_eu','Emulates a targeted APT intrusion focused on credential access, discovery, collection, and exfiltration paths.',180,CURRENT_TIMESTAMP),
('Account takeover / credential stuffing','Credential-stuffing fraud operator','Take over customer or employee accounts via credential abuse',ARRAY['TA0006','TA0001','TA0005'],ARRAY['T1110','T1078','T1556','T1212'],'threat_intelligence','Emulates large-scale credential stuffing and account-takeover techniques against auth surfaces.',60,CURRENT_TIMESTAMP),
('Public-facing app compromise → internal pivot','Opportunistic external attacker','Breach a public-facing application and pivot toward internal services',ARRAY['TA0001','TA0002','TA0007','TA0008'],ARRAY['T1190','T1059','T1046','T1021'],'red_team','Emulates exploiting an internet-facing app then pivoting to internal/remote services.',90,CURRENT_TIMESTAMP),
('Assumed-breach / insider','Malicious insider or compromised account','Assess the blast radius reachable from a valid foothold',ARRAY['TA0004','TA0007','TA0008','TA0009'],ARRAY['T1078','T1087','T1068','T1021','T1005'],'red_team','Starts from a valid account (grey-box) to measure what a compromised insider could reach and collect.',90,CURRENT_TIMESTAMP);
