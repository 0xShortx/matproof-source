---
title: "DORA RTS/ITS Key Technical Standards"
source: "ESA Joint Committee Technical Standards"
articles: "RTS/ITS"
framework: "dora"
category: "rts_its"
---

# DORA Regulatory Technical Standards (RTS) and Implementing Technical Standards (ITS)

## Overview

The European Supervisory Authorities (ESAs) - EBA, ESMA, and EIOPA - were mandated to develop regulatory technical standards (RTS) and implementing technical standards (ITS) to further specify DORA requirements. These were delivered in two batches.

## Batch 1 - Published January 2024

### RTS on ICT Risk Management Framework (Article 15)

Specifies detailed requirements for the ICT risk management framework, including:

**ICT security policies and procedures:**
- Scope and objectives of the ICT risk management framework
- ICT governance and organisation
- ICT risk management processes
- Information classification scheme and asset register
- ICT operations security policies
- Network security management
- Project and change management
- Physical security policies

**ICT asset management:**
- Identification and classification of ICT assets
- Life cycle management of ICT assets
- Vulnerability management

**Encryption and cryptographic controls:**
- Cryptographic policy requirements
- Key management procedures
- Data encryption standards (in transit and at rest)

**ICT operations security:**
- Capacity and performance management
- ICT change management
- Backup, restoration and recovery

**Network security:**
- Network segmentation policies
- Network traffic filtering and monitoring
- Secure connections and encrypted channels

**ICT project and change management:**
- Project governance framework
- Testing methodology
- Change management procedures
- Release management controls

### RTS on ICT Incident Classification (Article 18(3))

Establishes criteria for classifying ICT-related incidents as major:

**Classification criteria and thresholds:**

| Criterion | Major Incident Threshold |
|-----------|------------------------|
| Clients affected | >10% of all clients, or >100,000 clients, or clients critical to the financial entity |
| Duration | >24 hours for critical services, >2 hours with significant impact |
| Geographical spread | ≥2 Member States affected |
| Data losses | Any loss of confidentiality affecting sensitive/personal data; integrity/availability losses affecting critical functions |
| Critical services | Core banking, payment processing, trading systems impaired |
| Economic impact | Direct costs >€100,000 or >0.1% of CET1 capital (whichever is lower) |

**Incident severity levels:**
- **Critical:** All or most of the above criteria met; service completely unavailable
- **High (Major):** Multiple criteria met; significant service degradation
- **Medium:** Some criteria partially met; limited service impact
- **Low:** Minimal impact; no significant client effect

**Recurring incidents:** Incidents recurring within 3 months that individually are not major, but cumulatively meet the criteria, shall be classified as a single major incident.

### RTS on Incident Reporting (Article 20)

**Reporting timelines:**
- **Initial notification:** Within 4 hours of classifying as major (max 24 hours from detection)
- **Intermediate report:** Within 72 hours after initial notification
- **Final report:** Within 1 month after the latest intermediate report

**Initial notification content:**
- Incident reference and detection timestamp
- Classification as major and criteria met
- Brief description and affected services
- Estimated number of affected clients
- Geographical scope
- Initial impact assessment

**Intermediate report content:**
- Updated information from initial report
- Root cause analysis (if available)
- Remediation actions taken and planned
- Recovery timeline estimate
- Escalation to management body confirmation

**Final report content:**
- Complete root cause analysis
- Total actual impact figures (replacing estimates)
- Complete timeline of events
- Total financial impact
- Lessons learned
- Corrective actions implemented
- Follow-up measures planned

### ITS on Register of Information for ICT Third-Party (Article 28(3))

Specifies the format and content of the register of information:

**Required information per contractual arrangement:**
- Contract identification and parties
- Start date, end date, renewal conditions
- ICT service description
- Functions supported (critical/important or not)
- Service provider information
- Data location (processing and storage)
- Sub-contracting arrangements
- Assessment date and results
- Exit strategy status

## Batch 2 - Published July 2024

### RTS on TLPT (Threat-Led Penetration Testing) (Article 26(11))

**TLPT Framework Requirements:**

**Scope determination:**
- Must cover critical or important functions
- Include live production systems
- Assess all relevant underlying ICT systems
- Scope validated by competent authority

**Testing methodology:**
- Based on TIBER-EU framework
- Three phases: Threat Intelligence, Red Team Testing, Closure

**Threat Intelligence phase:**
- Targeted threat intelligence specific to the financial entity
- Analysis of current threat landscape
- Identification of attack scenarios
- Duration: typically 6-10 weeks

**Red Team Testing phase:**
- Active testing against production systems
- Simulate realistic attack scenarios
- Duration: typically 10-12 weeks
- Must demonstrate actual exploitation, not just vulnerability identification

**Closure phase:**
- Purple team exercise (collaboration between red team and blue team)
- Remediation planning
- Management body sign-off
- Report to competent authority

**Tester requirements:**
- Certified and accredited
- Independent from the entity
- Professional indemnity insurance
- Proven TLPT/red team experience

**Frequency:** At least every 3 years (competent authority may adjust)

### RTS on Subcontracting of Critical Functions (Article 30(5))

Requirements for managing sub-contracting chains:
- Approval process for sub-contracting critical functions
- Monitoring of sub-contractor performance
- Contractual flow-down provisions
- Right to audit sub-contractors
- Exit provisions for sub-contracting arrangements

### RTS on Oversight Harmonisation (Articles 31-44)

**Designation criteria for critical ICT third-party service providers:**
- Systemic importance assessment
- Substitutability analysis
- Concentration risk evaluation
- Cross-border service provision

**Oversight activities:**
- Annual general investigation
- On-site inspections
- Recommendations and corrective measures
- Reporting obligations

### RTS on Estimation of Aggregated Costs and Losses from Major Incidents

Specifies methodology for calculating:
- Direct financial costs (incident response, recovery, fines)
- Indirect costs (reputational damage, business loss)
- Gross vs. net losses (after insurance recovery)
- Aggregation methodology across incidents

## Key Implementation Considerations

1. **Proportionality applies:** Simplified requirements for microenterprises and small entities
2. **Group-level application:** Requirements apply at individual and consolidated level
3. **Documentation:** All ICT risk management activities must be thoroughly documented
4. **Regular review:** Framework and policies must be reviewed at least annually
5. **Management body involvement:** Active oversight and approval required at board level
6. **Third-party inclusion:** ICT service providers must be included in testing and incident management
