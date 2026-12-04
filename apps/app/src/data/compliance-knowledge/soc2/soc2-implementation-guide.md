---
title: "SOC 2 Implementation Guide"
source: "AICPA TSP Section 100"
articles: "AT-C 105, AT-C 205, TSP Section 100"
framework: "soc2"
category: "practical"
---

# SOC 2 Implementation Guide

## Overview

This guide provides practical guidance for organizations preparing for and undergoing a SOC 2 examination. It covers the end-to-end process from initial planning through audit completion, including common pitfalls and best practices.

---

## Type I vs Type II: Choosing the Right Report

### Type I Report

A Type I report evaluates the design and implementation of controls at a specific point in time. The auditor assesses whether controls exist and are suitably designed to meet the applicable Trust Service Criteria, but does not test whether they operated effectively over a period.

**When to choose Type I**:
- First-time SOC 2 engagement with recently implemented controls
- Customer or prospect requires a SOC 2 report within 3 months
- Controls have been in place for less than 3 months
- Stepping stone toward a Type II report
- Budget constraints preclude a full Type II examination

**Typical timeline**: 4-8 weeks of preparation, 2-4 weeks of audit fieldwork

### Type II Report

A Type II report evaluates both the design and the operating effectiveness of controls over a defined period, typically 3 to 12 months. The auditor tests controls by sampling evidence across the entire review period.

**When to choose Type II**:
- Controls have been operating for at least 3 months (6+ months preferred)
- Enterprise customers explicitly require Type II
- Organization has completed a Type I and is ready to progress
- Ongoing compliance demonstration is needed
- Industry expectation is Type II (SaaS, cloud services, fintech)

**Typical audit period**: 3-12 months (6 or 12 months most common)
**Typical timeline**: Audit period + 4-8 weeks of fieldwork + 2-4 weeks for report issuance

### Transition Strategy

Most organizations follow this progression:

1. **Months 1-3**: Readiness assessment and gap remediation
2. **Month 4**: Type I audit (point-in-time assessment)
3. **Months 4-15**: Controls operate under Type II observation period (12 months ideal)
4. **Month 16**: Type II audit fieldwork
5. **Annually thereafter**: Annual Type II renewal

Some organizations with mature security programs skip Type I entirely and proceed directly to Type II with a shorter initial period (3-6 months).

---

## SOC 2 Report Structure

A SOC 2 report consists of five sections:

### Section I: Independent Service Auditor's Report (Opinion)

The auditor's formal opinion on whether the controls were suitably designed (Type I) or suitably designed and operating effectively (Type II). This is the section customers and prospects read first. The opinion can be:

- **Unqualified (clean)**: Controls meet all applicable criteria
- **Qualified**: Controls meet most criteria but have one or more exceptions
- **Adverse**: Controls do not meet the criteria in a material way
- **Disclaimer**: Auditor could not obtain sufficient evidence to form an opinion

### Section II: Management's Assertion

A written statement from the organization's management asserting that:
- The system description is accurate and complete
- Controls were suitably designed (and operating effectively, for Type II)
- The criteria used for evaluation are appropriate

### Section III: System Description

A detailed description of the system being audited, including:
- Nature of the services provided
- Principal service commitments and system requirements
- Components of the system:
  - Infrastructure (hardware, operating systems, networks)
  - Software (applications, system software, utilities)
  - People (roles, responsibilities)
  - Procedures (automated and manual)
  - Data (transaction data, files, databases)
- System boundaries and scope
- Relevant aspects of the control environment, risk assessment, information and communication, and monitoring
- Complementary user entity controls (CUECs) - controls customers are expected to implement
- Complementary subservice organization controls (CSOCs) - controls vendors are expected to implement

### Section IV: Description of Controls, Tests, and Results

This is the largest section of the report. For each Trust Service Criterion:
- The control(s) implemented to address the criterion
- For Type II: The tests performed by the auditor and the results
- Any exceptions or deviations noted

### Section V: Other Information (Optional)

Management may include additional information not covered by the auditor's opinion, such as future plans, additional context, or supplementary data. This section is explicitly not covered by the auditor's opinion.

---

## Readiness Assessment Process

A readiness assessment is a pre-audit evaluation that identifies gaps between current controls and SOC 2 requirements. It is strongly recommended before the first SOC 2 engagement.

### Step 1: Define Scope

- **Trust Service Categories**: Determine which categories to include (Security is mandatory; add Availability, Confidentiality, Processing Integrity, and/or Privacy as needed based on customer requirements and service commitments)
- **System boundaries**: Define what systems, applications, infrastructure, and personnel are in scope
- **Subservice organizations**: Identify third-party service providers that are part of the system (cloud providers, managed service providers, SaaS tools)
- **Carve-out vs. inclusive method**: Decide whether to carve out subservice organizations (describe but exclude their controls) or include them (the subservice organization's controls are tested as part of the audit)

### Step 2: Gap Analysis

Map existing controls to each applicable Trust Service Criterion:

1. List all applicable criteria (Common Criteria + supplemental criteria for selected categories)
2. For each criterion, identify existing controls that address it
3. Assess whether existing controls are sufficient or have gaps
4. Document gaps and prioritize remediation
5. Identify controls that need to be created from scratch

### Step 3: Gap Remediation

Address identified gaps in priority order:

**High priority** (address first):
- Missing policies (information security, access control, incident response, change management)
- No access reviews or deprovisioning procedures
- No vulnerability management program
- No incident response plan
- No vendor management program
- Missing encryption for data at rest or in transit

**Medium priority**:
- Incomplete documentation of existing controls
- Informal procedures that need formalization
- Missing training records
- Incomplete asset inventory
- Missing or outdated risk assessment

**Lower priority** (can be addressed during observation period):
- Process optimization and automation
- Enhanced monitoring and alerting
- Additional policy detail or formalization
- Metric tracking and reporting improvements

### Step 4: Evidence Collection Preparation

Establish systems and processes to collect and retain evidence before the audit period begins:
- Configure centralized log management
- Implement ticketing systems for change management and access requests
- Set up automated policy acknowledgment tracking
- Establish recurring schedules for access reviews, vulnerability scans, and risk assessments
- Create evidence repositories organized by Trust Service Criterion

---

## Evidence Collection Best Practices

### General Principles

1. **Collect as you go**: Do not wait until the audit to gather evidence. Collect and organize evidence continuously throughout the review period.
2. **Screenshots and exports**: Save timestamped screenshots and data exports as evidence. Ensure dates are visible.
3. **Automation**: Use compliance automation platforms (Vanta, Drata, Secureframe, Thoropass, Tugboat Logic) to continuously collect evidence.
4. **Consistency**: Evidence should demonstrate that controls operated consistently throughout the review period, not just at specific points.
5. **Completeness**: Every criterion needs at least one piece of evidence. Most need multiple.

### Evidence Types by Category

**Policies and Procedures**:
- Approved policy documents with version history and review dates
- Policy acknowledgment records (employee sign-off)
- Procedure documents with step-by-step instructions

**Configuration Evidence**:
- Screenshots of security configurations (firewall rules, encryption settings, access controls)
- Infrastructure-as-Code files demonstrating security configurations
- Cloud provider security configuration exports
- Automated configuration compliance scan results

**Process Evidence**:
- Ticketing system records (access requests, change requests, incidents)
- Approval workflows showing management authorization
- Meeting minutes (security reviews, risk assessments, board meetings)
- Training completion records

**Monitoring Evidence**:
- Vulnerability scan reports (showing dates across the review period)
- Penetration test reports
- SIEM alerts and resolution records
- Uptime monitoring reports
- Access review completion records

**Third-Party Evidence**:
- Vendor SOC reports
- Cloud provider compliance certifications
- Penetration test reports from third-party testers
- Background check completion records from screening providers

### Evidence Organization

Organize evidence in a structure that maps to the Trust Service Criteria:

```
/evidence
  /CC1-control-environment
    /CC1.1-integrity-ethics
      code-of-conduct-v2.pdf
      ethics-training-completion-2025.csv
      employee-acknowledgments-2025.xlsx
    /CC1.2-board-oversight
      board-meeting-minutes-Q1-2025.pdf
      security-briefing-presentation-Q2-2025.pdf
    ...
  /CC2-communication
  /CC3-risk-assessment
  ...
  /A1-availability (if in scope)
  /C1-confidentiality (if in scope)
  /PI1-processing-integrity (if in scope)
```

---

## Common Control Gaps and Remediation

### Top 10 Gaps Found During Readiness Assessments

| # | Gap | Criteria | Remediation | Timeline |
|---|-----|----------|-------------|----------|
| 1 | No formal information security policy | CC5.3 | Draft, approve, and distribute comprehensive InfoSec policy | 2-4 weeks |
| 2 | No periodic access reviews | CC6.3, CC6.5 | Implement quarterly access reviews for all critical systems | 1-2 weeks to start, ongoing |
| 3 | No formal risk assessment | CC3.1-CC3.4 | Conduct risk assessment using a standard methodology (NIST, ISO) | 2-4 weeks |
| 4 | Missing encryption at rest | CC6.7, C1.1 | Enable encryption on databases, file storage, and endpoints | 1-4 weeks depending on scope |
| 5 | No vendor management program | CC9.1 | Create vendor inventory, conduct risk assessments, review vendor SOC reports | 4-6 weeks |
| 6 | No formal incident response plan | CC7.3, CC7.4 | Develop IRP with classification, roles, procedures, and test it | 2-3 weeks |
| 7 | No change management process | CC8.1 | Implement change request, review, approval, and testing workflow | 2-4 weeks |
| 8 | Missing security awareness training | CC1.4, CC2.2 | Select training platform, deploy to all employees, track completion | 1-2 weeks |
| 9 | No vulnerability management program | CC7.1 | Deploy vulnerability scanner, establish scanning schedule and remediation SLAs | 1-3 weeks |
| 10 | Shared accounts or missing MFA | CC6.2, CC6.3 | Eliminate shared accounts, deploy MFA on all critical systems | 1-4 weeks |

### Remediation Prioritization Framework

1. **Blocking** (must fix before audit period starts): Missing policies, no access controls, no logging
2. **Critical** (fix within first month of audit period): Incomplete access reviews, missing encryption, no vulnerability scanning
3. **Important** (fix within first quarter): Process documentation, training gaps, vendor management formalization
4. **Enhancement** (fix during audit period): Automation, monitoring improvements, metric tracking

---

## Mapping to Other Frameworks

### ISO 27001 Mapping

SOC 2 and ISO 27001 share significant overlap, particularly in security controls. Key mappings:

| SOC 2 Criteria | ISO 27001 Controls |
|----------------|-------------------|
| CC1 (Control Environment) | A.5 (Policies), A.6 (Organization), A.7 (HR Security) |
| CC2 (Communication) | A.5.1 (Policies), A.7.2.2 (Awareness) |
| CC3 (Risk Assessment) | 6.1 (Risk Assessment), 8.2 (Risk Assessment) |
| CC4 (Monitoring) | 9.1 (Monitoring), 9.2 (Internal Audit), 10.1 (Nonconformity) |
| CC5 (Control Activities) | A.8 (Asset Management), A.12 (Operations Security) |
| CC6 (Access Controls) | A.9 (Access Control), A.11 (Physical Security) |
| CC7 (System Operations) | A.12 (Operations Security), A.16 (Incident Management) |
| CC8 (Change Management) | A.12.1.2 (Change Management), A.14.2 (Development) |
| CC9 (Risk Mitigation) | A.15 (Supplier Relationships) |
| A1 (Availability) | A.17 (Business Continuity) |
| C1 (Confidentiality) | A.8.2 (Classification), A.10 (Cryptography) |

Organizations with ISO 27001 certification will find that 60-80% of SOC 2 requirements are already addressed. The main gaps are typically in formal documentation of the system description and in specific testing requirements.

### DORA Mapping

For organizations subject to the Digital Operational Resilience Act (DORA):

| SOC 2 Criteria | DORA Articles |
|----------------|--------------|
| CC3 (Risk Assessment) | Article 6 (ICT risk management framework) |
| CC5 (Control Activities) | Article 9 (Protection and prevention) |
| CC6 (Access Controls) | Article 9 (Protection and prevention) |
| CC7 (System Operations) | Article 10 (Detection), Article 11 (Response and recovery) |
| CC8 (Change Management) | Article 8 (Identification), Article 9 (Protection) |
| CC9 (Risk Mitigation) | Articles 28-44 (ICT third-party risk) |
| A1 (Availability) | Article 11 (Response and recovery), Article 12 (Backup policies) |
| PI1 (Processing Integrity) | Article 9 (Data integrity) |

DORA adds requirements beyond SOC 2, particularly around ICT third-party risk management, digital operational resilience testing (including threat-led penetration testing), and ICT-related incident reporting to regulators.

### NIST CSF Mapping

| SOC 2 Criteria | NIST CSF Functions |
|----------------|-------------------|
| CC1, CC2, CC3 | Identify (ID) |
| CC5, CC6 | Protect (PR) |
| CC7.1, CC7.2 | Detect (DE) |
| CC7.3, CC7.4, CC7.5 | Respond (RS) |
| A1.2, A1.3 | Recover (RC) |

---

## Continuous Compliance

### The Problem with Point-in-Time Compliance

Traditional compliance approaches treat audits as annual events with a scramble to collect evidence before the auditor arrives. This approach leads to:
- Evidence gaps when controls lapsed during the review period
- Significant time investment in evidence gathering
- Risk of audit exceptions from periods when controls were not operating
- Compliance fatigue and team burnout

### Continuous Compliance Approach

1. **Automate evidence collection**: Use compliance automation platforms to continuously gather evidence from cloud providers, identity providers, endpoint management tools, and ticketing systems
2. **Embed controls in workflows**: Make controls part of daily operations rather than separate compliance activities (e.g., access reviews built into HR workflows, change management built into CI/CD pipelines)
3. **Monitor control health continuously**: Set up dashboards and alerts for control effectiveness (e.g., alert when MFA coverage drops below 100%, when vulnerability scan SLAs are missed)
4. **Regular internal reviews**: Conduct quarterly internal control assessments rather than waiting for the annual audit
5. **Maintain evidence repositories**: Keep evidence organized and current throughout the year, not just before audits

### Compliance Automation Tools

| Tool | Strengths | Consideration |
|------|-----------|---------------|
| Vanta | Wide integration library, automated evidence collection, trust center | Market leader, higher price point |
| Drata | Strong automation, good UI, multi-framework | Growing integration library |
| Secureframe | Good for startups, fast implementation | Fewer enterprise features |
| Thoropass (formerly Laika) | Combined platform + auditor | Less flexibility in auditor choice |
| Tugboat Logic | Policy templates, risk management | Acquired by OneTrust |
| Sprinto | Cost-effective, good for SMBs | Newer in the market |

These tools typically provide:
- Automated evidence collection via API integrations
- Policy templates and management
- Employee onboarding and training tracking
- Continuous monitoring and alerting
- Auditor collaboration portals
- Multi-framework support (SOC 2, ISO 27001, HIPAA, etc.)

---

## Auditor Selection Criteria

### What to Evaluate

1. **CPA firm qualification**: Must be a licensed CPA firm (SOC 2 is an attestation engagement under AICPA standards)
2. **SOC 2 experience**: Number of SOC 2 engagements completed, years of experience
3. **Industry expertise**: Familiarity with your industry and technology stack
4. **Team qualifications**: CISA, CISSP, or similar certifications on the audit team
5. **Peer review**: CPA firms undergo peer review; check for clean peer review opinions
6. **Communication style**: Responsive, clear communication throughout the engagement
7. **Technology**: Secure evidence sharing portal, integration with compliance automation tools
8. **Pricing transparency**: Clear pricing with no hidden fees for additional testing or meetings
9. **Timeline reliability**: Track record of delivering reports on time
10. **References**: Request and check references from similar organizations

### Common Auditor Types

| Type | Examples | Typical Price Range | Best For |
|------|---------|-------------------|----------|
| Big Four | Deloitte, PwC, EY, KPMG | $100,000-$500,000+ | Large enterprises, public companies |
| National firms | BDO, Grant Thornton, RSM | $50,000-$200,000 | Mid-market companies |
| Regional/specialty | Schellman, A-LIGN, Coalfire, Prescient Assurance | $20,000-$80,000 | SaaS companies, startups, technology firms |
| Boutique | Various | $15,000-$50,000 | Small companies, straightforward scopes |

### Engagement Process

1. **RFP/Selection** (2-4 weeks): Issue RFP, evaluate proposals, select auditor
2. **Scoping** (1-2 weeks): Define scope, categories, system boundaries, subservice organizations
3. **Planning** (1-2 weeks): Establish timeline, evidence requirements, communication cadence
4. **Fieldwork** (2-6 weeks): Evidence review, control testing, walkthroughs, interviews
5. **Draft report** (1-2 weeks): Auditor prepares draft report for management review
6. **Management review** (1 week): Organization reviews draft for factual accuracy
7. **Final report** (1 week): Report finalized and issued

---

## Cost Expectations and Timeline

### Cost Factors

| Factor | Impact on Cost |
|--------|---------------|
| Number of Trust Service Categories | Each additional category adds 10-25% to cost |
| Type I vs Type II | Type II is typically 30-50% more than Type I |
| Audit period length | Longer periods require more sampling and testing |
| System complexity | More systems = more testing = higher cost |
| Number of subservice organizations | Each vendor adds scope |
| Organization size | More employees means more access reviews, training records |
| Readiness level | Poor readiness leads to more auditor time on exceptions and follow-ups |
| Auditor tier | Big Four costs significantly more than specialty firms |

### Typical Cost Ranges

| Scenario | Estimated Cost | Notes |
|----------|---------------|-------|
| Type I, Security only, startup (< 50 employees) | $15,000-$30,000 | Simplest engagement |
| Type I, Security + Availability, SMB | $25,000-$50,000 | Common first engagement |
| Type II, Security + Availability, SMB | $35,000-$75,000 | Standard annual engagement |
| Type II, Security + Availability + Confidentiality, mid-market | $50,000-$120,000 | Multiple categories |
| Type II, SOC 2+, enterprise | $80,000-$250,000+ | Additional frameworks |

These ranges cover auditor fees only. Additional costs include:
- Compliance automation platform: $10,000-$50,000/year
- Penetration testing: $10,000-$40,000
- Vulnerability scanning tools: $3,000-$15,000/year
- Security awareness training platform: $2,000-$10,000/year
- Internal staff time for preparation and evidence collection

### Typical Timeline (First SOC 2)

| Phase | Duration | Key Activities |
|-------|----------|----------------|
| Readiness assessment | 2-4 weeks | Gap analysis, scope definition |
| Gap remediation | 4-12 weeks | Policy creation, control implementation |
| Type I audit (optional) | 3-6 weeks | Point-in-time assessment |
| Type II observation period | 3-12 months | Controls operating, evidence collecting |
| Type II audit fieldwork | 4-8 weeks | Evidence review, testing, interviews |
| Report issuance | 2-4 weeks | Draft review, finalization |
| **Total (first year)** | **6-18 months** | From decision to Type II report |

### Ongoing Annual Timeline

| Phase | Duration | Timing |
|-------|----------|--------|
| Continuous evidence collection | Ongoing | Throughout the year |
| Mid-year internal review | 1-2 weeks | Month 6 of audit period |
| Pre-audit readiness check | 1-2 weeks | 1 month before audit period ends |
| Type II audit fieldwork | 3-6 weeks | Immediately after audit period ends |
| Report issuance | 2-4 weeks | After fieldwork completion |

---

## Tips for a Successful SOC 2 Engagement

### Before the Audit

1. **Start early**: Begin preparation at least 6 months before you need the report
2. **Get executive buy-in**: SOC 2 requires cross-functional cooperation; leadership support is essential
3. **Define scope carefully**: Overly broad scope increases cost and complexity; too narrow raises questions about coverage
4. **Invest in automation**: Compliance automation tools pay for themselves in time savings
5. **Document everything**: If it is not documented, it did not happen (from the auditor's perspective)
6. **Conduct a readiness assessment**: Identify and fix gaps before the audit period begins

### During the Audit

7. **Assign a compliance lead**: One person should own the relationship with the auditor and coordinate evidence requests
8. **Respond promptly to requests**: Delayed responses extend the audit timeline and increase costs
9. **Provide context**: Do not just send documents; explain how controls work in practice
10. **Be honest about gaps**: Auditors respect transparency and will work with you on exceptions
11. **Keep a request tracker**: Log every auditor request, its status, and who is responsible for providing the evidence

### After the Audit

12. **Address exceptions immediately**: Create a remediation plan for any exceptions in the report
13. **Share the report appropriately**: Use NDAs for sharing with customers and prospects
14. **Start preparing for next year**: Review the audit experience and implement improvements
15. **Maintain controls year-round**: Do not let controls lapse between audits
16. **Update the system description**: Keep it current as systems and processes change
