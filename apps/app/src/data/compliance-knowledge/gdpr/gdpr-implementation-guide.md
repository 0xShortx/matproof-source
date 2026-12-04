---
title: "GDPR Implementation Guide"
source: "Implementation Guidance"
articles: "Cross-reference"
framework: "gdpr"
category: "practical"
---

# GDPR Implementation Guide

## GDPR Compliance Roadmap

### Phase 1: Assessment and Preparation (Months 1-2)
1. Conduct a data mapping exercise to understand all personal data processing activities
2. Create the Records of Processing Activities (ROPA) per Article 30
3. Assess the lawful basis for each processing activity (Article 6)
4. Identify gaps in current practices against GDPR requirements
5. Appoint a DPO if required (Article 37)
6. Establish a privacy governance structure

### Phase 2: Policy and Process Design (Months 3-4)
1. Draft or update privacy notices (Articles 13-14)
2. Establish data subject rights procedures (Articles 15-22)
3. Implement consent management mechanisms (Article 7)
4. Create data processing agreements with all processors (Article 28)
5. Develop breach notification procedures (Articles 33-34)
6. Design DPIA process and templates (Article 35)
7. Define data retention policies and schedules

### Phase 3: Technical Implementation (Months 5-7)
1. Implement technical security measures (Article 32)
2. Deploy data protection by design and by default (Article 25)
3. Set up consent management platform
4. Implement data subject request handling system
5. Configure breach detection and response capabilities
6. Establish international transfer safeguards (Chapter V)
7. Deploy data loss prevention and monitoring tools

### Phase 4: Training and Launch (Month 8)
1. Train all employees on GDPR obligations and company policies
2. Conduct specialised training for teams handling personal data
3. Test data subject request procedures
4. Run breach response simulation exercises
5. Final review of all documentation and processes
6. Go-live with GDPR compliance programme

### Phase 5: Ongoing Compliance
1. Regular audits of processing activities
2. Annual review of privacy impact assessments
3. Continuous monitoring of data processing operations
4. Periodic training refreshers
5. Stay current with supervisory authority guidance
6. Update ROPA when processing changes

## Data Mapping and Records of Processing Activities (ROPA)

**Required for:** All organisations, unless fewer than 250 employees AND processing is not occasional AND does not include special categories/criminal data AND is not likely to result in a risk.

**Controller ROPA must include:**
- Name and contact details of the controller, joint controllers, representative, and DPO
- Purposes of the processing
- Description of the categories of data subjects and personal data
- Categories of recipients
- Transfers to third countries (with safeguards documentation)
- Envisaged time limits for erasure
- General description of technical and organisational security measures

**Practical tips:**
- Use a centralised register (spreadsheet, GRC tool, or dedicated privacy management software)
- Involve all departments - personal data processing occurs across the entire organisation
- Review and update at least annually, and whenever a new processing activity is introduced
- Link ROPA entries to DPIAs where applicable

## Lawful Basis Assessment

For each processing activity, determine and document the lawful basis:

| Lawful Basis | When to Use | Key Considerations |
|---|---|---|
| **Consent (Art. 6(1)(a))** | Marketing, cookies, optional profiling | Must be freely given, specific, informed, unambiguous; can be withdrawn |
| **Contract (Art. 6(1)(b))** | Providing services, employment | Must be genuinely necessary; cannot bundle unrelated processing |
| **Legal obligation (Art. 6(1)(c))** | Tax reporting, AML/KYC, employment law | Must identify the specific law; document the obligation |
| **Vital interests (Art. 6(1)(d))** | Emergency medical situations | Narrow scope; use only when no other basis is available |
| **Public interest (Art. 6(1)(e))** | Public authorities, research | Requires basis in EU or Member State law |
| **Legitimate interests (Art. 6(1)(f))** | Fraud prevention, network security, business analytics | Requires balancing test (LIA); not available for public authorities |

## Privacy Notice Requirements

Privacy notices must be concise, transparent, intelligible, and easily accessible, using clear and plain language (Article 12).

**Must include:**
- Identity and contact details of the controller
- Contact details of the DPO (if applicable)
- Purposes and lawful basis for processing
- Legitimate interests pursued (if applicable)
- Categories of recipients
- Details of transfers to third countries and safeguards
- Retention period or criteria used to determine it
- Data subject rights (access, rectification, erasure, restriction, portability, objection)
- Right to withdraw consent (if applicable)
- Right to lodge a complaint with a supervisory authority
- Whether provision of data is statutory/contractual requirement and consequences of failure to provide
- Existence of automated decision-making, including profiling, with meaningful information about the logic, significance and consequences

## Consent Management

**Valid consent requirements:**
- **Freely given:** Not conditional on service provision (no "consent wall" for non-essential processing)
- **Specific:** Separate consent for separate purposes
- **Informed:** Data subject knows who the controller is and what the processing entails
- **Unambiguous indication:** Clear affirmative action (pre-ticked boxes are invalid)
- **Withdrawable:** As easy to withdraw as to give; withdrawal does not affect lawfulness of prior processing

**Implementation:**
- Cookie consent banners with granular controls (essential, analytics, marketing)
- Consent records maintained (who consented, when, how, what they were told)
- Mechanism for easy withdrawal (preference centre)
- Regular review of consents (refresh if processing changes materially)

## Data Subject Access Request (DSAR) Process

**Timeline:** Respond within one month (extendable by two months for complex or numerous requests).

**Process:**
1. Receive request (any channel - verbal, written, electronic)
2. Verify identity of the requester
3. Log the request and start the clock
4. Search all systems for the data subject's personal data
5. Review data for third-party information and exemptions
6. Compile response with all required information (Article 15)
7. Provide data in a commonly used electronic format if requested electronically
8. Send response to the data subject
9. Document the request and response for accountability

**Fees:** First copy is free. Reasonable fee for further copies or manifestly unfounded/excessive requests.

## Data Retention Policies

- Define retention periods for each category of personal data based on purpose
- Document the lawful basis for retention
- Implement automated deletion or anonymisation where possible
- Regular audits to verify retention compliance
- Backup data must also be subject to retention periods
- Consider legal hold requirements that may override deletion schedules

## DPO Requirements

**Mandatory when:**
- Public authority or body (except courts in judicial capacity)
- Core activities require regular and systematic monitoring of data subjects on a large scale
- Core activities consist of large-scale processing of special categories or criminal data

**DPO responsibilities:**
- Inform and advise on GDPR obligations
- Monitor compliance
- Provide advice on DPIAs
- Cooperate with and act as contact point for the supervisory authority
- Have regard to the risk associated with processing operations

**DPO independence:** Must not receive instructions regarding exercise of tasks. Must not be dismissed or penalised for performing tasks. Reports directly to the highest management level.

## Data Processing Agreements (Art. 28)

Every engagement of a processor requires a binding written agreement covering:
- Subject-matter, duration, nature and purpose of processing
- Type of personal data and categories of data subjects
- Controller obligations and rights
- Processor obligations: only on documented instructions, confidentiality, security (Art. 32), sub-processor controls, assistance with data subject rights, assistance with security/breach/DPIA obligations, deletion/return of data, audit rights

## International Transfer Mechanisms Post-Schrems II

Following the Schrems II judgment (C-311/18), organisations must:
1. **Map international transfers** - identify all transfers outside the EEA
2. **Identify the transfer mechanism** - adequacy decision, SCCs, BCRs, or derogation
3. **Conduct Transfer Impact Assessment (TIA)** for non-adequate countries
4. **Implement supplementary measures** if the TIA reveals inadequate protection
5. **Document and regularly review** the assessment

**Supplementary measures may include:**
- Strong encryption with keys held solely in the EU
- Pseudonymisation before transfer
- Split processing across jurisdictions
- Contractual commitments regarding government access requests

## Breach Response Procedures

1. **Detect and contain:** Identify the breach, contain it, preserve evidence
2. **Assess risk:** Determine scope, affected data subjects, likely consequences
3. **Notify supervisory authority:** Within 72 hours if risk to rights and freedoms (Art. 33)
4. **Notify data subjects:** Without undue delay if high risk (Art. 34)
5. **Document:** Record all breaches in the breach register, regardless of notification
6. **Remediate:** Implement measures to prevent recurrence
7. **Review:** Post-incident review and update of security measures

## Fines and Enforcement

**Two tiers of administrative fines:**

| Tier | Maximum Fine | Applies To |
|---|---|---|
| **Lower (Art. 83(4))** | €10M or 2% of annual global turnover (whichever is higher) | Controller/processor obligations, certification body obligations, monitoring body obligations |
| **Upper (Art. 83(5-6))** | €20M or 4% of annual global turnover (whichever is higher) | Basic processing principles, data subject rights, international transfers, non-compliance with supervisory authority orders |

**Factors for determining fine amount:** Nature, gravity and duration of the infringement; intentional or negligent character; actions taken to mitigate damage; degree of responsibility (technical and organisational measures); any previous infringements; cooperation with the authority; categories of personal data affected; manner in which the infringement became known; adherence to approved codes of conduct or certification.

## GDPR Mapping to Other Frameworks

### GDPR ↔ ISO 27001:2022

| GDPR Article | ISO 27001 Control | Area |
|---|---|---|
| Art. 5 (Principles) | A.5.1, A.5.10 | Policies, Acceptable use |
| Art. 25 (Privacy by design) | A.8.25, A.8.27 | Secure development, Architecture |
| Art. 28 (Processor) | A.5.19-5.23 | Supplier management |
| Art. 32 (Security) | A.8.24, A.8.5, A.8.2 | Encryption, Authentication, Privileged access |
| Art. 33-34 (Breach notification) | A.5.24-5.28 | Incident management |
| Art. 35 (DPIA) | 6.1.2 (Risk assessment) | Risk management |

### GDPR ↔ SOC 2

| GDPR Article | SOC 2 Criteria | Area |
|---|---|---|
| Art. 5 (Principles) | Privacy criteria (P1) | Privacy |
| Art. 9 (Special categories) | C1.1-C1.2 | Confidentiality |
| Art. 25 (Privacy by design) | CC5.1-CC5.3 | Control activities |
| Art. 32 (Security) | CC6.1-CC6.8 | Access controls |
| Art. 33 (Breach notification) | CC7.3-CC7.5 | Incident response |

### GDPR ↔ DORA

| GDPR Article | DORA Article | Area |
|---|---|---|
| Art. 32 (Security) | Art. 9 (Protection) | Security measures |
| Art. 33-34 (Breach notification) | Art. 17-23 (Incidents) | Incident reporting |
| Art. 28 (Processor) | Art. 28-44 (Third-party) | Third-party management |
| Art. 35 (DPIA) | Art. 6 (Risk framework) | Risk management |

## German-Specific GDPR Implementation (BDSG)

The Bundesdatenschutzgesetz (BDSG) supplements the GDPR for Germany:

- **DPO requirement:** Organisations with 20+ persons regularly processing personal data by automated means must appoint a DPO (stricter than GDPR)
- **Supervisory authorities:** BfDI (federal) and 16 Landesdatenschutzbeauftragte (state level)
- **Employee data:** Section 26 BDSG provides specific rules for processing employee data
- **Video surveillance:** Section 4 BDSG regulates video surveillance of publicly accessible areas
- **Consumer scoring:** Section 31 BDSG provides rules on the use of probability values (credit scoring)

## Key EDPB Guidelines

- Guidelines 05/2020 on Consent under Regulation 2016/679
- Guidelines 07/2020 on Controller and Processor Concepts
- Guidelines 01/2021 on Examples Regarding Data Breach Notification
- Guidelines 04/2022 on the Calculation of Administrative Fines
- Guidelines 01/2022 on Data Subject Rights - Right of Access
- Guidelines on Transfers and Supplementary Measures (post-Schrems II)
- Guidelines on Data Protection by Design and by Default
- Guidelines 2/2023 on Technical Scope of Art. 5(3) of ePrivacy Directive
