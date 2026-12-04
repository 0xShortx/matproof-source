---
title: "BaFin DORA Implementation Guidance"
source: "BaFin, MaRisk, BAIT"
articles: "BaFin-specific"
framework: "dora"
category: "guidance"
---

# BaFin DORA Implementation Guidance

## BaFin's Role Under DORA

BaFin (Bundesanstalt für Finanzdienstleistungsaufsicht) is the designated competent authority for DORA supervision of German financial entities. BaFin oversees compliance with:
- ICT risk management requirements (Chapter II)
- Incident reporting (Chapter III)
- Digital operational resilience testing (Chapter IV)
- ICT third-party risk management (Chapter V)

## DORA and Existing German Regulation

### MaRisk (Mindestanforderungen an das Risikomanagement)

DORA supersedes many MaRisk IT requirements but MaRisk remains relevant for broader risk management:

**Areas where DORA replaces MaRisk IT requirements:**
- ICT risk management framework (DORA Art. 5-16 replaces MaRisk AT 7.2)
- IT outsourcing risk management (DORA Art. 28-44 replaces MaRisk AT 9)
- IT incident management (DORA Art. 17-23 replaces MaRisk AT 4.3.2)
- Business continuity for IT (DORA Art. 11-12 replaces MaRisk AT 7.3)

**Areas where MaRisk remains applicable:**
- General risk management principles (MaRisk AT 1-3)
- Credit risk management
- Market risk management
- Liquidity risk management
- Overall business continuity (non-IT specific)
- Internal audit requirements (supplementing DORA)

### BAIT (Bankaufsichtliche Anforderungen an die IT)

BAIT will be largely superseded by DORA but certain guidance remains relevant:

**BAIT sections replaced by DORA:**
- IT strategy → DORA Art. 6(8) digital operational resilience strategy
- IT governance → DORA Art. 5 governance and organisation
- Information risk management → DORA Art. 6-8 ICT risk management
- Information security management → DORA Art. 9 protection and prevention
- User access management → DORA Art. 9(4)(c) access controls
- IT project and change management → DORA Art. 9(4)(e)
- IT operations → DORA Art. 7 ICT systems, protocols and tools
- IT outsourcing → DORA Chapter V

**BAIT-specific guidance that supplements DORA:**
- Detailed implementation examples for German banking sector
- German-specific IT audit requirements
- Specific expectations on IT governance roles (ISB - Informationssicherheitsbeauftragter)

### VAIT, KAIT, ZAIT

Similarly, sector-specific IT requirements for insurance (VAIT), capital management companies (KAIT), and payment services (ZAIT) are repealed (effective January 17, 2025) and replaced by DORA's uniform requirements.

## BaFin DORA Supervision Approach

### Proportionality Implementation

BaFin applies DORA's proportionality principle (Art. 4) considering:
- **Size:** Total assets, number of employees, market share
- **Complexity:** Range of services, cross-border activities, group structures
- **Risk profile:** Systemic importance, interconnectedness
- **ICT maturity:** Current state of IT infrastructure and controls

**BaFin categorisation for supervision intensity:**
- **Large/significant institutions:** Full DORA compliance, TLPT mandatory, enhanced reporting
- **Medium institutions:** Full DORA compliance, proportionate testing
- **Small/less significant institutions:** Simplified ICT risk management (Art. 16), basic testing
- **Microenterprises:** Minimal requirements per Art. 16

### Incident Reporting to BaFin

**Reporting channel:** BaFin's electronic reporting system (Meldeplattform)

**Timelines (per RTS):**
- **Initial notification:** Within 4 hours of major incident classification (max 24 hours from detection)
- **Intermediate report:** Within 72 hours
- **Final report:** Within 1 month

**BaFin-specific expectations:**
- Reports must be in German or English
- Use BaFin's standard reporting templates
- Include BaFin reference numbers in follow-up reports
- Significant cyber threats may be reported voluntarily
- Payment-related incidents: separate reporting stream for credit institutions and payment service providers

**BaFin contact for ICT incidents:**
- Email reporting via BaFin Meldeplattform
- Telephone hotline for critical incidents outside business hours
- Mandatory escalation for incidents affecting financial stability

### TLPT (Threat-Led Penetration Testing) Under BaFin

BaFin coordinates TLPT for German financial entities based on the TIBER-DE framework (aligned with TIBER-EU):

**Designation for TLPT:**
- BaFin designates entities required to perform TLPT
- Based on systemic importance, ICT risk profile, and interconnectedness
- Primarily affects: large banks, significant insurance companies, central counterparties

**TIBER-DE process:**
- Scoping and regulatory engagement with BaFin
- Threat intelligence phase
- Red team testing phase
- Closure and reporting to BaFin
- Attestation issuance by BaFin

**Frequency:** At least every 3 years (BaFin may require more frequent testing)

## Gap Analysis: MaRisk/BAIT to DORA

### Key New Requirements Under DORA (Not in MaRisk/BAIT)

| DORA Requirement | Article | MaRisk/BAIT Gap |
|-----------------|---------|-----------------|
| Digital operational resilience strategy | Art. 6(8) | New requirement - specific strategy document |
| ICT risk tolerance levels | Art. 6(8)(b) | New - explicit risk appetite for ICT |
| ICT third-party register of information | Art. 28(3) | Enhanced - standardised format required |
| TLPT mandatory for designated entities | Art. 26 | New - TIBER-DE was voluntary |
| Major incident classification criteria | Art. 18 | Enhanced - standardised criteria and thresholds |
| Structured incident reporting (3-phase) | Art. 19 | Enhanced - specific timelines and content |
| Sub-contracting chain oversight | Art. 30(2)(a) | Enhanced - explicit sub-contracting provisions |
| ICT concentration risk assessment | Art. 29 | New - systematic concentration risk analysis |
| Information sharing arrangements | Art. 45 | New - formalised threat intelligence sharing |
| Exit strategies for critical ICT providers | Art. 30(3)(f) | Enhanced - mandatory transition plans |

### Recommended Gap Remediation Steps

1. **Assess current state:** Map existing MaRisk/BAIT controls to DORA requirements
2. **Identify gaps:** Focus on new requirements listed above
3. **Prioritise:** Critical gaps first (incident reporting, ICT risk framework, third-party management)
4. **Implement:** Create or update policies, procedures, and controls
5. **Test:** Validate through internal audit and resilience testing
6. **Document:** Maintain evidence of compliance for BaFin review

## BaFin Expectations for ICT Risk Management

### Management Body Responsibilities (Art. 5)

BaFin expects the Vorstand (management board) to:
- Personally approve ICT risk management framework
- Receive regular ICT risk reports (at least quarterly)
- Complete ICT risk training annually
- Approve the digital operational resilience strategy
- Review and approve ICT business continuity plans
- Oversee ICT third-party arrangements

### ISB (Informationssicherheitsbeauftragter) Role

Under DORA, the ISB role remains relevant and should be aligned with:
- Art. 6(1) ICT risk management framework ownership
- Art. 14 communication strategies
- Art. 17 incident management coordination
- The ISB should have direct reporting line to Vorstand

### Three Lines of Defence Model

BaFin expects DORA compliance within the three lines of defence:
- **First line:** IT operations, development teams - day-to-day ICT risk management
- **Second line:** Risk management, compliance, ISB - ICT risk oversight and monitoring
- **Third line:** Internal audit - independent assurance of ICT risk management effectiveness
