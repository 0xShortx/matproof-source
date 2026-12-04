---
title: "SOC 2 Trust Service Criteria Overview"
source: "AICPA TSP Section 100"
articles: "TSP 100, AT-C 105, AT-C 205"
framework: "soc2"
category: "standard"
---

# SOC 2 Trust Service Criteria Overview

## Introduction

SOC 2 (System and Organization Controls 2) is an auditing framework developed by the American Institute of Certified Public Accountants (AICPA). It evaluates an organization's information systems relevant to security, availability, processing integrity, confidentiality, and privacy. SOC 2 reports are based on the Trust Service Criteria (TSC), which are organized into five categories. The Security category (Common Criteria) is always required; the remaining four are optional and selected based on the nature of the services provided.

SOC 2 is governed by the AICPA's attestation standards, specifically AT-C Section 105 (Concepts Common to All Attestation Engagements) and AT-C Section 205 (Examination Engagements). The Trust Service Criteria themselves are defined in TSP Section 100.

## The Five Trust Service Categories

### 1. Security (Common Criteria) - Always Required

The Security category, implemented through the Common Criteria (CC), is the foundational and mandatory component of every SOC 2 examination. It addresses whether the system is protected against unauthorized access, unauthorized disclosure of information, and damage to systems that could compromise the availability, integrity, confidentiality, or privacy of information or systems.

The Common Criteria are organized into nine groups (CC1 through CC9), derived from the 17 principles of the COSO Internal Control Framework (2013):

| CC Group | Name | COSO Alignment | Focus |
|----------|------|----------------|-------|
| CC1 | Control Environment | Principles 1-5 | Integrity, ethics, board oversight, organizational structure, competence, accountability |
| CC2 | Communication and Information | Principles 13-15 | Quality information, internal communication, external communication |
| CC3 | Risk Assessment | Principles 6-9 | Risk objectives, risk identification, fraud risk, managing change |
| CC4 | Monitoring Activities | Principles 16-17 | Ongoing evaluations, deficiency communication |
| CC5 | Control Activities | Principles 10-12 | Control selection, technology controls, policy deployment |
| CC6 | Logical and Physical Access Controls | N/A (TSC-specific) | Access management, authentication, physical security |
| CC7 | System Operations | N/A (TSC-specific) | Infrastructure monitoring, incident detection and response, recovery |
| CC8 | Change Management | N/A (TSC-specific) | Change authorization, testing, approval |
| CC9 | Risk Mitigation | N/A (TSC-specific) | Vendor management, additional risk mitigation |

CC1 through CC5 map directly to the COSO framework. CC6 through CC9 are supplemental criteria specific to the Trust Service Criteria that address technology and operational concerns not explicitly covered by COSO.

### 2. Availability (A1)

The Availability category addresses whether the system is available for operation and use as committed or agreed. This is relevant for organizations that provide SaaS platforms, cloud services, data centers, or any service where uptime commitments exist.

Availability criteria cover:
- **A1.1**: Maintaining infrastructure, software, and data to support system availability
- **A1.2**: Recovering from environmental threats, natural disasters, and disruptions
- **A1.3**: Testing recovery and business continuity plans

Availability is commonly included in SOC 2 reports for organizations with SLAs, hosting services, or critical infrastructure dependencies.

### 3. Confidentiality (C1)

The Confidentiality category addresses whether information designated as confidential is protected as committed or agreed. Confidential information includes data such as business plans, intellectual property, internal price lists, financial information, and other data that an organization has agreed to protect.

Confidentiality criteria cover:
- **C1.1**: Identifying and maintaining confidential information
- **C1.2**: Disposing of confidential information when no longer needed

Note: Confidentiality differs from Privacy. Confidentiality applies to any type of sensitive business information, while Privacy specifically addresses personal information.

### 4. Processing Integrity (PI1)

The Processing Integrity category addresses whether system processing is complete, valid, accurate, timely, and authorized to meet the entity's objectives. This is critical for organizations that process transactions, perform calculations, or handle data transformations on behalf of their customers.

Processing Integrity criteria cover:
- **PI1.1**: Defining processing specifications
- **PI1.2**: Ensuring input completeness and accuracy
- **PI1.3**: Ensuring processing completeness and accuracy
- **PI1.4**: Ensuring output completeness and accuracy
- **PI1.5**: Storing inputs and outputs accurately

Processing Integrity is commonly included for payment processors, financial platforms, data analytics services, and any system where data accuracy is critical to the service commitment.

### 5. Privacy (P1) - Rarely in Scope

The Privacy category addresses whether personal information is collected, used, retained, disclosed, and disposed of in conformity with the commitments in the entity's privacy notice and with criteria set forth by the AICPA. Privacy criteria are organized around the Generally Accepted Privacy Principles (GAPP).

Privacy criteria groups:
- **P1**: Notice and communication of objectives
- **P2**: Choice and consent
- **P3**: Collection
- **P4**: Use, retention, and disposal
- **P5**: Access
- **P6**: Disclosure and notification
- **P7**: Quality
- **P8**: Monitoring and enforcement

Privacy is rarely included in SOC 2 reports because:
- Organizations typically address privacy through separate frameworks (GDPR, CCPA, HIPAA)
- The Privacy criteria overlap significantly with regulatory requirements that have their own compliance mechanisms
- Including Privacy substantially increases audit scope and cost
- Many auditors recommend addressing privacy through SOC 2+ additional criteria or separate privacy assessments

When privacy is a primary concern, organizations often pursue a SOC 2 Type II with the Security and Confidentiality categories and address privacy through regulatory compliance programs.

## SOC 2 Report Types

### Type I Report

A SOC 2 Type I report evaluates the **design** of controls at a **specific point in time** (a single date).

- **Scope**: Whether controls are suitably designed and implemented
- **Period**: A single date (e.g., "as of December 31, 2025")
- **What it proves**: The organization has controls in place that are properly designed to meet the applicable Trust Service Criteria
- **What it does NOT prove**: That controls operated effectively over a period of time
- **Use case**: First-time SOC 2 organizations, organizations needing a quick compliance artifact, bridge reports while preparing for Type II
- **Timeline**: Typically 1-3 months to prepare, audit itself takes 2-4 weeks
- **Auditor effort**: Less extensive because no testing of operating effectiveness over time

### Type II Report

A SOC 2 Type II report evaluates both the **design and operating effectiveness** of controls over a **defined period of time**.

- **Scope**: Whether controls are suitably designed and operated effectively throughout the review period
- **Period**: A continuous period, typically 3-12 months (e.g., "January 1, 2025 through December 31, 2025")
- **What it proves**: Controls were not only designed properly but also functioned correctly throughout the audit period
- **What it does NOT prove**: Compliance beyond the review period
- **Use case**: Organizations with mature compliance programs, enterprise customers requiring Type II, ongoing compliance demonstration
- **Timeline**: The review period itself is 3-12 months; audit fieldwork typically takes 4-8 weeks after the period ends
- **Auditor effort**: Significantly more extensive; includes sampling, testing, and evidence review across the full period

### Type I vs Type II Decision Matrix

| Factor | Choose Type I | Choose Type II |
|--------|--------------|----------------|
| First SOC 2 audit | Yes | If controls are already mature |
| Customer requires it | If Type I is acceptable | If Type II is explicitly required |
| Timeline pressure | Need report within 3 months | Can plan 6-12+ months ahead |
| Control maturity | Controls recently implemented | Controls operating for 3+ months |
| Enterprise sales | Acceptable for initial deals | Required for large enterprise contracts |
| Renewal/ongoing | Transition to Type II after first year | Standard for annual renewals |

Most organizations start with a Type I report and transition to a Type II report in the following year. Some organizations with mature security programs skip Type I entirely.

## SOC 2+ (Additional Subject Matters and Criteria)

SOC 2+ extends a standard SOC 2 examination by incorporating additional frameworks, regulations, or criteria into the same audit engagement. This allows organizations to demonstrate compliance with multiple standards through a single report.

### How SOC 2+ Works

A SOC 2+ report includes:
1. The standard SOC 2 Trust Service Criteria evaluation
2. Additional criteria from one or more supplementary frameworks
3. A single auditor's opinion covering both the TSC and the additional criteria

### Common SOC 2+ Additions

| Additional Framework | Why It's Added | Common Industries |
|---------------------|----------------|-------------------|
| HIPAA | Healthcare data protection requirements | Healthcare SaaS, health tech |
| CSA STAR | Cloud-specific security controls | Cloud service providers |
| NIST 800-53 | Federal security standards | Government contractors |
| NIST CSF | Cybersecurity framework alignment | Critical infrastructure |
| ISO 27001 | International security standard mapping | Global organizations |
| HITRUST CSF | Health information trust framework | Healthcare, insurance |
| PCI DSS | Payment card security | Payment processors |
| GDPR | EU data protection requirements | Companies with EU customers |
| CMMC | Cybersecurity maturity for DoD | Defense contractors |

### Benefits of SOC 2+

- **Efficiency**: Single audit engagement covers multiple frameworks, reducing audit fatigue
- **Cost savings**: Combined audit is cheaper than separate audits for each framework
- **Unified report**: Stakeholders receive one comprehensive report
- **Mapping**: Demonstrates how controls satisfy requirements across multiple standards

### Considerations

- SOC 2+ increases audit scope, cost, and preparation time
- The additional criteria must be well-defined and mappable to TSC controls
- Not all CPA firms are qualified to audit all additional frameworks
- The organization must have controls in place that address both TSC and the additional criteria

## Selecting Trust Service Categories

When determining which categories to include in a SOC 2 examination:

1. **Security (Common Criteria)**: Always included. Non-negotiable.
2. **Availability**: Include if you have SLAs, uptime commitments, or provide infrastructure/platform services
3. **Confidentiality**: Include if you handle sensitive business data, trade secrets, or have contractual confidentiality obligations
4. **Processing Integrity**: Include if you process transactions, perform calculations, or transform data where accuracy is critical
5. **Privacy**: Include only if personal information handling is central to your service and not better addressed by regulatory frameworks

### Common Category Combinations

| Service Type | Typical Categories |
|-------------|-------------------|
| SaaS Platform | Security + Availability |
| Cloud Infrastructure | Security + Availability + Confidentiality |
| Payment Processing | Security + Processing Integrity |
| Data Analytics | Security + Confidentiality + Processing Integrity |
| Healthcare SaaS | Security + Availability + Confidentiality (+ HIPAA via SOC 2+) |
| HR/Payroll SaaS | Security + Availability + Confidentiality |

## Relationship Between Categories

The Common Criteria (Security) form the foundation for all other categories. Many controls required for Availability, Confidentiality, Processing Integrity, and Privacy are already addressed by the Common Criteria. The supplemental categories add specific requirements on top of the CC foundation.

For example:
- CC6 (Access Controls) supports Confidentiality (restricting access to sensitive data)
- CC7 (System Operations) supports Availability (monitoring and incident response)
- CC8 (Change Management) supports Processing Integrity (ensuring changes don't corrupt processing)

Organizations should not view the categories as independent silos but as an integrated control framework where the Common Criteria provide the base and additional categories add depth in specific areas.
