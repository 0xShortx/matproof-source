---
title: "ISO 27001:2022 Implementation Guide"
source: "ISO/IEC 27001:2022"
articles: "Implementation guidance"
framework: "iso27001"
category: "practical"
---

# ISO 27001:2022 - Practical Implementation Guide

This guide provides practical advice for organizations seeking to implement an ISMS and achieve ISO 27001:2022 certification.

---

## Certification Process Overview

### Stage 1 Audit (Documentation Review)

The Stage 1 audit is a readiness assessment conducted by the certification body, typically on-site or remotely.

**Purpose:** Determine whether the organization is ready for the Stage 2 certification audit.

**What auditors evaluate:**
- ISMS scope and boundaries
- Information security policy and objectives
- Risk assessment methodology and risk treatment plan
- Statement of Applicability (SoA)
- Internal audit results and management review records
- Documented information required by ISO 27001
- Organizational readiness and resource availability

**Typical duration:** 1-2 days for small/medium organizations.

**Outcome:** The auditor produces a report identifying any areas of concern, potential nonconformities, and recommendations. The organization must address significant gaps before proceeding to Stage 2. Typically 1-3 months between Stage 1 and Stage 2.

### Stage 2 Audit (Certification Audit)

The Stage 2 audit is the full certification assessment conducted on-site.

**Purpose:** Verify the effective implementation and operation of the ISMS.

**What auditors evaluate:**
- Implementation and effectiveness of all Annex A controls in the SoA
- Evidence that the ISMS processes are operating effectively
- Risk assessment and risk treatment implementation
- Personnel interviews to verify awareness and competence
- Operational procedures and practices
- Monitoring, measurement, and performance evaluation
- Internal audit and management review effectiveness
- Continual improvement activities

**Typical duration:** 3-10 days depending on organizational size and complexity.

**Outcome:** The auditor issues findings categorized as major nonconformities, minor nonconformities, or opportunities for improvement. Major nonconformities must be resolved before certification is granted. Minor nonconformities require a corrective action plan and may be verified at the first surveillance audit.

---

## Statement of Applicability (SoA)

The SoA is a mandatory document (required by Clause 6.1.3) and is one of the most critical documents auditors review.

### What the SoA Contains

For each of the 93 Annex A controls, the SoA must document:
1. **Whether the control is applicable** (included or excluded)
2. **Justification for inclusion** - why the control is necessary (linked to risk assessment results)
3. **Justification for exclusion** - why excluded controls are not necessary
4. **Implementation status** - whether the control is fully implemented, partially implemented, or planned
5. **How the control is implemented** - reference to policies, procedures, or technical measures

### How to Create the SoA

1. Complete the risk assessment and risk treatment process first
2. Identify the controls necessary to implement the risk treatment options
3. Compare your selected controls against all 93 Annex A controls
4. Verify no necessary controls have been omitted
5. Document the justification for each inclusion and exclusion
6. Record the current implementation status
7. Have the SoA approved by management
8. Review and update the SoA regularly (at least annually or when significant changes occur)

### Common Mistakes

- Excluding controls without proper justification
- Not linking controls back to risk assessment results
- Outdated SoA that does not reflect current implementation status
- Treating the SoA as a one-time exercise rather than a living document

---

## Risk Assessment Methodology

ISO 27001 requires a risk assessment process but does not prescribe a specific methodology. ISO 27005 provides guidance on information security risk management that aligns with ISO 27001.

### Key Requirements for the Methodology

- Must produce consistent, valid, and comparable results
- Must identify risks to confidentiality, integrity, and availability
- Must identify risk owners
- Must assess realistic likelihood and potential impact
- Must determine risk levels
- Must include risk acceptance criteria

### Common Approaches

**Asset-based approach:** Identify assets, threats, vulnerabilities, and assess risk to each asset. Traditional and thorough but can be resource-intensive.

**Scenario-based approach:** Identify risk scenarios relevant to the organization and assess likelihood and impact. More efficient for organizations with limited resources.

**Process-based approach:** Identify risks to business processes rather than individual assets. Good alignment with business objectives.

### Risk Treatment Options

1. **Modify (Mitigate):** Implement controls to reduce risk to an acceptable level
2. **Avoid:** Eliminate the activity or condition that gives rise to the risk
3. **Share (Transfer):** Share the risk with another party (insurance, outsourcing)
4. **Retain (Accept):** Accept the risk with informed management approval

---

## Documentation Requirements

### Mandatory Documented Information

ISO 27001 explicitly requires the following documented information:
- ISMS scope (4.3)
- Information security policy (5.2)
- Risk assessment process (6.1.2)
- Risk treatment process (6.1.3)
- Statement of Applicability (6.1.3)
- Information security objectives (6.2)
- Evidence of competence (7.2)
- Operational planning and control documentation (8.1)
- Results of risk assessments (8.2)
- Results of risk treatment (8.3)
- Monitoring and measurement results (9.1)
- Internal audit programme and results (9.2)
- Management review results (9.3)
- Nonconformities and corrective actions (10.1)

### Additional Documentation Typically Needed

- Risk register
- Risk treatment plan
- Topic-specific policies (access control, cryptography, physical security, etc.)
- Operating procedures
- Asset inventory
- Roles and responsibilities documentation
- Training and awareness records
- Incident management procedures
- Business continuity plans
- Supplier security assessments

---

## Internal Audit Process

Internal audits are mandatory (Clause 9.2) and must be conducted at planned intervals.

### Audit Programme Requirements

- Cover all ISMS requirements over the audit cycle (typically 1-3 years)
- Consider the importance of processes and results of previous audits
- Define audit criteria, scope, frequency, and methods
- Ensure auditor objectivity and impartiality (auditors must not audit their own work)

### Typical Audit Process

1. **Plan:** Develop annual audit programme and individual audit plans
2. **Prepare:** Review documentation, prepare checklists, notify auditees
3. **Execute:** Conduct opening meeting, gather evidence through interviews, document review, observation, and testing
4. **Report:** Document findings, categorize as conformities, observations, minor or major nonconformities
5. **Follow up:** Track corrective actions, verify effectiveness

### Tips for Effective Internal Audits

- Train internal auditors (ISO 19011 provides guidance on audit competence)
- Use a risk-based approach to prioritize audit areas
- Focus on evidence of effective implementation, not just documentation
- Include technical testing (vulnerability scans, access reviews) alongside process audits
- Ensure management receives and acts on audit findings

---

## Management Review Requirements

Management reviews are mandatory (Clause 9.3) and must include specific inputs and produce specific outputs.

### Required Inputs

- Status of actions from previous reviews
- Changes in external and internal issues
- Changes in needs and expectations of interested parties
- Feedback on information security performance (nonconformities, monitoring results, audit results, objective fulfilment)
- Feedback from interested parties
- Risk assessment results and risk treatment plan status
- Opportunities for continual improvement

### Required Outputs

- Decisions related to continual improvement
- Any needs for changes to the ISMS

### Best Practices

- Conduct at least annually (many organizations do quarterly)
- Ensure top management participation
- Prepare a structured agenda covering all required inputs
- Document decisions and action items with owners and deadlines
- Track completion of actions from previous reviews

---

## Common Nonconformities

Certification bodies frequently identify the following nonconformities:

1. **Incomplete risk assessment** - not covering all assets, threats, or information types within scope
2. **SoA not aligned with risk assessment** - controls not traceable to identified risks
3. **Lack of management commitment** - no evidence of top management involvement
4. **Inadequate internal audit** - auditors auditing their own work, insufficient coverage, lack of technical auditing
5. **Missing or outdated documentation** - policies not reviewed, procedures not reflecting actual practice
6. **Insufficient awareness training** - no evidence of regular security awareness activities
7. **Access control gaps** - excessive access rights, lack of regular access reviews, shared accounts
8. **Incomplete incident management** - no formal process, incidents not documented or followed up
9. **Supplier security not addressed** - no assessment of supplier security, missing contractual clauses
10. **Monitoring and measurement gaps** - no defined KPIs, no evidence of security monitoring
11. **Corrective actions not effective** - root cause not addressed, recurring nonconformities
12. **Business continuity gaps** - plans not tested, recovery objectives not defined

---

## Surveillance and Recertification Audits

### Surveillance Audits (Annual)

After initial certification, surveillance audits occur annually (typically at 12-month intervals).

**What they cover:**
- Follow-up on previous findings and corrective actions
- Internal audit and management review records
- Selected Annex A controls (not all controls every year, but all covered over the 3-year cycle)
- Any significant changes to the ISMS
- Complaints and stakeholder feedback
- Use of certification marks

**Typical duration:** 60-70% of the Stage 2 audit duration.

### Recertification Audit (Every 3 Years)

The certificate is valid for 3 years. Before expiry, a recertification audit is conducted.

**What it covers:** Similar to a Stage 2 audit, covering all ISMS requirements and all Annex A controls in the SoA. Reviews the overall effectiveness of the ISMS over the 3-year period.

---

## Mapping to Other Frameworks

### ISO 27001 and DORA (Digital Operational Resilience Act)

DORA applies to EU financial entities and has significant overlap with ISO 27001:
- ICT risk management framework aligns with Clauses 6, 8 (risk assessment and treatment)
- ICT incident management maps to A.5.24-A.5.28
- Digital operational resilience testing maps to A.8.8, A.8.29
- ICT third-party risk management maps to A.5.19-A.5.23
- Information sharing maps to A.5.6, A.5.7

An ISO 27001-certified organization has a strong foundation for DORA compliance but will need to address DORA-specific requirements (threat-led penetration testing, ICT third-party register, oversight framework).

### ISO 27001 and SOC 2

SOC 2 Trust Services Criteria (TSC) map extensively to ISO 27001:
- CC1-CC5 (Common Criteria) align with Clauses 4-10
- CC6 (Logical and Physical Access) maps to A.5.15-A.5.18, A.7.1-A.7.2, A.8.2-A.8.5
- CC7 (System Operations) maps to A.8.6-A.8.9, A.8.15-A.8.16
- CC8 (Change Management) maps to A.8.32
- CC9 (Risk Mitigation) maps to Clauses 6 and 8
- Availability criteria map to A.5.29-A.5.30, A.8.13-A.8.14
- Confidentiality criteria map to A.5.12-A.5.14, A.8.10-A.8.12
- Processing Integrity maps to A.8.25-A.8.29
- Privacy maps to A.5.34

### ISO 27001 and GDPR

ISO 27001 supports GDPR compliance but does not fully satisfy all GDPR requirements:
- A.5.34 directly addresses privacy and PII protection
- Risk assessment (Clause 6) supports GDPR's requirement for DPIA
- A.5.12 (Classification) supports data categorization
- A.8.10-A.8.12 support data minimization and erasure rights
- Incident management (A.5.24-A.5.28) supports breach notification requirements
- Supplier management (A.5.19-A.5.23) supports processor requirements

GDPR-specific requirements not directly addressed: lawful basis for processing, data subject rights procedures, data protection officer appointment, cross-border transfer mechanisms, privacy by design and by default.

---

## ISO 27001:2022 Transition from 2013 Version

Organizations certified to ISO 27001:2013 must transition to the 2022 version. The transition deadline was October 31, 2025.

### Key Changes in the 2022 Version

**Clause changes (minor updates):**
- Clause 4.2: New requirement to determine which interested party requirements will be addressed through the ISMS
- Clause 6.2: Objectives must be monitored and available as documented information
- Clause 6.3: New clause requiring planned changes to the ISMS
- Clause 8.1: Expanded requirements for operational planning and control of outsourced processes
- Clause 9.3: Updated management review inputs
- Clause 10: Clauses 10.1 and 10.2 reordered (nonconformity before continual improvement)

**Annex A restructuring (major changes):**
The 2013 version had 114 controls in 14 categories (A.5-A.18). The 2022 version has 93 controls in 4 themes:
- A.5: Organizational controls (37 controls)
- A.6: People controls (8 controls)
- A.7: Physical controls (14 controls)
- A.8: Technological controls (34 controls)

### New Controls Added in 2022

11 new controls were introduced:
1. **A.5.7 Threat intelligence** - collecting and analysing threat information
2. **A.5.23 Information security for use of cloud services** - cloud-specific security management
3. **A.5.30 ICT readiness for business continuity** - ICT continuity planning and testing
4. **A.7.4 Physical security monitoring** - continuous monitoring of premises
5. **A.8.9 Configuration management** - managing security configurations
6. **A.8.10 Information deletion** - secure deletion when no longer needed
7. **A.8.11 Data masking** - anonymization and pseudonymization
8. **A.8.12 Data leakage prevention** - DLP measures
9. **A.8.16 Monitoring activities** - anomalous behaviour detection
10. **A.8.23 Web filtering** - managing access to external websites
11. **A.8.28 Secure coding** - applying secure coding principles

### Control Attributes (New Concept in 2022)

Each control now has five attributes for filtering and sorting:
1. **Control type:** Preventive, Detective, Corrective
2. **Information security properties:** Confidentiality, Integrity, Availability
3. **Cybersecurity concepts:** Identify, Protect, Detect, Respond, Recover
4. **Operational capabilities:** Governance, Asset Management, Information Protection, Human Resource Security, Physical Security, System and Network Security, Application Security, Secure Configuration, Identity and Access Management, Threat and Vulnerability Management, Continuity, Supplier Relationships Security, Legal and Compliance, Information Security Event Management, Information Security Assurance
5. **Security domains:** Governance and Ecosystem, Protection, Defence, Resilience

---

## Cost and Timeline Expectations

### Typical Timeline

| Phase | Duration | Activities |
|-------|----------|------------|
| Gap analysis | 2-4 weeks | Assess current state against ISO 27001 requirements |
| ISMS design | 4-8 weeks | Define scope, policy, risk methodology, roles |
| Risk assessment | 4-8 weeks | Identify, analyse, evaluate, and treat risks |
| Control implementation | 8-24 weeks | Implement selected controls, create procedures |
| Operation and evidence | 8-12 weeks | Run the ISMS, collect evidence of operation |
| Internal audit | 2-4 weeks | Conduct internal audit, address findings |
| Management review | 1-2 weeks | Conduct management review |
| Stage 1 audit | 1-2 days | Certification body readiness assessment |
| Gap remediation | 4-8 weeks | Address Stage 1 findings |
| Stage 2 audit | 3-10 days | Certification audit |

**Total typical timeline: 9-18 months** from project initiation to certification, depending on organizational size, complexity, and current maturity level.

### Typical Costs

| Cost Category | Small Org (< 50 people) | Medium Org (50-250 people) | Large Org (250+ people) |
|---------------|------------------------|---------------------------|------------------------|
| Consulting/advisory | $15,000-$40,000 | $40,000-$100,000 | $100,000-$300,000+ |
| Certification audit fees | $8,000-$15,000 | $15,000-$40,000 | $40,000-$100,000+ |
| Tooling (GRC, SIEM, etc.) | $5,000-$20,000/yr | $20,000-$80,000/yr | $80,000-$300,000+/yr |
| Personnel (dedicated ISMS manager) | Part-time role | 1 FTE | 2-5 FTE |
| Annual surveillance audits | $5,000-$10,000 | $10,000-$25,000 | $25,000-$60,000 |
| Training and awareness | $2,000-$5,000 | $5,000-$20,000 | $20,000-$50,000 |

---

## Tips for Small and Medium Enterprises (SMEs)

1. **Start with a focused scope.** You do not need to certify the entire organization at once. Start with a critical business process or department and expand later.

2. **Leverage existing processes.** Map existing quality management, IT security, and compliance processes to ISO 27001 requirements. You may already be doing much of what is required.

3. **Use a risk-based approach to documentation.** ISO 27001:2022 is less prescriptive about documentation than the 2013 version. Create documentation that is useful and proportionate to your risk, not documentation for its own sake.

4. **Combine roles.** In small organizations, the ISMS manager, risk owner, and internal auditor roles can be combined (with appropriate segregation of duties for internal audit). External parties can supplement internal audit capabilities.

5. **Adopt cloud-based GRC tools.** Affordable compliance management platforms can significantly reduce the effort of maintaining the ISMS, tracking controls, and managing evidence.

6. **Integrate with existing management systems.** If you already have ISO 9001 (Quality) or ISO 14001 (Environmental), leverage the common management system structure (Annex SL) for efficiency.

7. **Plan for ongoing maintenance.** Certification is not a one-time event. Budget for annual surveillance audits, continuous improvement activities, and dedicated management time.

8. **Use the control attributes.** The new control attributes in the 2022 version help prioritize implementation. Focus on preventive controls first, then detective and corrective.

9. **Engage top management early.** The most common barrier to certification is lack of management commitment. Ensure leadership understands the business case (customer requirements, competitive advantage, risk reduction).

10. **Consider integrated audits.** If pursuing multiple certifications (ISO 27001, SOC 2, DORA compliance), work with a certification body that offers integrated audit services to reduce audit fatigue and costs.
