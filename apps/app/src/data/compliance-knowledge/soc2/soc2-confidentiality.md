---
title: "SOC 2 Confidentiality Criteria (C1)"
source: "AICPA TSP Section 100"
articles: "C1.1, C1.2"
framework: "soc2"
category: "standard"
---

# SOC 2 Confidentiality Criteria (C1)

## Overview

The Confidentiality category of the Trust Service Criteria addresses whether information designated as confidential is protected as committed or agreed. Confidential information is information whose access is restricted to a specified set of persons or organizations. It includes, but is not limited to, business plans, intellectual property, proprietary financial data, internal pricing, customer lists, trade secrets, merger and acquisition information, legal documents, and any other data the entity has committed to protect.

Confidentiality is distinct from Privacy. Confidentiality applies to any type of sensitive information (including business and technical data), while Privacy specifically addresses personal information (PII) of individuals. An organization can have extensive confidentiality obligations without any Privacy criteria in scope.

The Confidentiality criteria consist of two points (C1.1 and C1.2). These criteria supplement the Common Criteria, particularly CC6 (Logical and Physical Access Controls) and CC7 (System Operations). Organizations that include Confidentiality in their SOC 2 scope must address both the Common Criteria and these supplemental criteria.

## Relationship to Common Criteria

The Confidentiality criteria build heavily on the access control and data protection foundations established by the Common Criteria:

| CC Criteria | Relationship to Confidentiality |
|-------------|----------------------------------|
| CC6.1 | Security infrastructure protects confidential data stores |
| CC6.2-CC6.3 | Access provisioning and authorization restrict who can access confidential data |
| CC6.5 | Access removal prevents unauthorized access to confidential data after role changes |
| CC6.7 | Transmission security protects confidential data in transit |
| CC7.2 | Monitoring detects unauthorized access to confidential information |
| CC7.3-CC7.4 | Incident response addresses confidentiality breaches |
| CC8.1 | Change management prevents unauthorized exposure of confidential data |
| CC9.1 | Vendor management ensures third parties protect confidential data |

---

## C1.1 - Identification and Maintenance of Confidential Information

**Criteria**: The entity identifies and maintains confidential information to meet the entity's objectives related to confidentiality.

### What This Means

The organization must have processes to identify what information is considered confidential, classify it appropriately, and implement controls to protect it throughout its lifecycle. This includes establishing data classification schemes, implementing access restrictions based on classification, applying encryption and other protective measures, and monitoring compliance with confidentiality requirements.

### Key Control Areas

**Data Classification**:
- Data classification policy defining classification levels (e.g., Public, Internal, Confidential, Restricted)
- Clear definitions and examples for each classification level
- Data owner assignment for critical data assets
- Classification procedures for new data and systems
- Labeling and marking requirements for confidential information
- Periodic review of classifications to ensure accuracy
- Default classification for unclassified data

Typical classification schemes:

| Level | Description | Examples | Controls Required |
|-------|-------------|----------|-------------------|
| Public | No restrictions on access or disclosure | Marketing materials, public website content | None |
| Internal | Limited to organization employees and authorized contractors | Internal policies, org charts, project documentation | Authentication required |
| Confidential | Restricted to specific groups or roles | Financial data, customer data, source code, business plans | Encryption, access control, audit logging |
| Restricted | Highest sensitivity, limited to named individuals | M&A data, legal matters, executive compensation, cryptographic keys | Strong encryption, MFA, strict access control, DLP |

**Access Restrictions Based on Classification**:
- Access to confidential information restricted based on need-to-know principle
- Role-based access controls (RBAC) aligned with data classification
- Additional authentication requirements for higher classifications (MFA for Restricted)
- Separation of duties for access to highly sensitive information
- Approval workflows for access to confidential data stores
- Temporary access grants with automatic expiration
- Access logging and monitoring for confidential data

**Encryption Requirements**:

*Encryption at Rest*:
- Full disk encryption on all endpoints (laptops, workstations)
- Database encryption for confidential data stores (TDE or application-level)
- File-level encryption for highly sensitive documents
- Encryption of backup media and backup data
- Cloud storage encryption (server-side and/or client-side)
- Encryption key management procedures
- Key rotation schedules and procedures

*Encryption in Transit*:
- TLS 1.2 or higher for all web traffic
- TLS for internal service-to-service communication
- Encrypted database connections
- VPN or encrypted tunnels for remote access
- Secure file transfer protocols (SFTP, SCP, HTTPS)
- Email encryption capabilities for confidential communications
- API encryption requirements for integrations

**Data Loss Prevention (DLP)**:
- DLP policies and rules for detecting confidential data exfiltration
- Endpoint DLP to prevent unauthorized copying or transfer of confidential data
- Network DLP to monitor and block confidential data leaving the network
- Cloud DLP to prevent unauthorized sharing of confidential data in cloud services
- Email DLP rules to detect and prevent confidential data in outbound emails
- Removable media controls (USB restrictions, mobile device policies)
- Cloud access security broker (CASB) for cloud application monitoring
- Regular DLP rule review and tuning

**Confidential Data Inventory**:
- Inventory of systems and data stores containing confidential information
- Data flow diagrams showing where confidential data is stored, processed, and transmitted
- Classification of data within each system
- Data owner and custodian assignments
- Third parties with access to confidential data
- Cross-border data transfer documentation

### Evidence Auditors Look For

- Data classification policy (approved, current version)
- Data classification training records
- Evidence of data classification applied to systems and data stores
- Data inventory or data mapping documentation
- Access control lists (ACLs) for confidential data stores
- Evidence of need-to-know access restrictions
- Encryption configurations for data at rest (disk encryption, database encryption)
- TLS/SSL configurations showing minimum TLS 1.2
- Encryption key management procedures and rotation records
- DLP tool configurations and rule sets
- DLP incident reports and resolution records
- Cloud security configurations protecting confidential data
- Third-party agreements with confidentiality obligations
- NDA (Non-Disclosure Agreement) templates and tracking
- Access review records for systems containing confidential data
- Audit logs showing access to confidential data stores

---

## C1.2 - Disposal of Confidential Information

**Criteria**: The entity disposes of confidential information to meet the entity's objectives related to confidentiality.

### What This Means

The organization must have processes to securely dispose of confidential information when it is no longer needed or when retention periods expire. Disposal must be complete and irreversible, ensuring that confidential data cannot be recovered. This applies to all forms of data: electronic, physical, and any copies held by third parties.

### Key Control Areas

**Data Retention Policy**:
- Retention periods defined for each data classification level and data type
- Legal and regulatory retention requirements identified and documented
- Retention schedule covering all major data categories
- Litigation hold procedures to preserve data when required by legal proceedings
- Regular review of retention periods against current legal and business requirements
- Data owner responsibility for determining retention needs

**Secure Disposal Procedures**:

*Electronic Data Disposal*:
- Secure deletion methods appropriate to media type:
  - Solid-state drives (SSDs): Cryptographic erasure, ATA Secure Erase
  - Hard disk drives (HDDs): NIST 800-88 compliant overwriting or degaussing
  - Cloud storage: Verified deletion with provider confirmation
  - Database records: Secure deletion or anonymization
  - Backup media: Rotation of encrypted backups with key destruction
  - Virtual machines: Secure decommissioning procedures
- Certificate of destruction for physical media
- Verification that deletion is complete and irreversible

*Physical Document Disposal*:
- Cross-cut shredding for confidential paper documents
- Secure shredding bins or locked containers in offices
- Third-party shredding service agreements with certificates of destruction
- Clean desk policy enforcement

*Third-Party Data Disposal*:
- Contractual requirements for third parties to dispose of confidential data upon termination
- Verification procedures confirming third-party data disposal
- Return or destruction confirmation from vendors
- Procedures for decommissioning SaaS applications and ensuring data removal

**Automated Disposal**:
- Automated data purging based on retention schedules
- Database archival and purging procedures
- Log rotation and deletion schedules
- Email retention and purging policies
- Backup rotation and expiration procedures
- Automated cloud resource decommissioning

**Disposal Tracking and Verification**:
- Disposal logs recording what was disposed of, when, and by whom
- Disposal method documented for each disposal event
- Certificates of destruction from third-party disposal services
- Verification sampling to confirm data is no longer accessible
- Annual review of disposal procedures for effectiveness

### Evidence Auditors Look For

- Data retention and disposal policy (approved, current version)
- Data retention schedule with defined periods by data type
- Records of data disposal events (electronic and physical)
- Certificates of destruction from media destruction vendors
- Secure deletion tool configurations and usage logs
- Hardware decommissioning procedures and records
- Cloud resource decommissioning procedures and records
- Third-party data return/destruction confirmations
- Evidence of automated purging mechanisms
- Shredding service agreements and certificates
- Litigation hold procedures and records
- Annual review of retention schedule

---

## Practical Considerations

### Scope Definition

When Confidentiality is in scope, the organization must clearly define:
1. What types of information are considered confidential (in the system description)
2. What commitments have been made regarding confidential information (SLAs, contracts, policies)
3. What systems store, process, or transmit confidential information
4. What third parties have access to confidential information

### Common Gaps

Organizations frequently have gaps in the following areas when pursuing Confidentiality criteria:

| Gap | Impact | Remediation |
|-----|--------|-------------|
| No formal data classification policy | Cannot demonstrate systematic identification of confidential data | Develop and deploy classification policy with training |
| Inconsistent encryption | Some data stores unencrypted | Conduct encryption inventory and remediate gaps |
| No DLP controls | Cannot detect or prevent data exfiltration | Implement DLP tools aligned with classification scheme |
| Missing retention schedules | No systematic disposal of confidential data | Define retention periods with legal review |
| Incomplete third-party coverage | Vendors with access to confidential data not contractually bound | Review and update vendor agreements with confidentiality clauses |
| No disposal verification | Cannot prove confidential data was properly destroyed | Implement disposal logging and verification procedures |

### Confidentiality vs. Privacy

| Aspect | Confidentiality (C1) | Privacy (P1) |
|--------|----------------------|---------------|
| Scope | Any sensitive information | Personal information (PII) only |
| Basis | Contractual and business commitments | Privacy notice commitments and privacy principles |
| Regulation | Generally contract-driven | Regulatory-driven (GDPR, CCPA, etc.) |
| Data types | Business plans, IP, financials, customer data, source code | Names, emails, SSNs, health data, browsing data |
| Individual rights | Not applicable | Access, correction, deletion rights |
| Common inclusion | Frequently included in SOC 2 | Rarely included in SOC 2 |

### Relationship to Other Frameworks

| Framework | Confidentiality Mapping |
|-----------|------------------------|
| ISO 27001 | A.8 Asset Management, A.10 Cryptography, A.12.3 Backup |
| NIST 800-53 | SC-8 Transmission Confidentiality, SC-28 Protection of Information at Rest, MP-6 Media Sanitization |
| GDPR | Articles 5(1)(f), 25, 32 (data protection principles and security measures) |
| DORA | Article 9 (Protection and prevention), Article 12 (Data integrity) |

---

## Key Metrics for Confidentiality

| Metric | Description | Target |
|--------|-------------|--------|
| Classification coverage | Percentage of data stores with classification assigned | 100% |
| Encryption at rest coverage | Percentage of confidential data stores encrypted | 100% |
| Encryption in transit coverage | Percentage of data transmission channels using TLS 1.2+ | 100% |
| DLP incidents | Number of DLP policy violations detected and resolved | Trending down |
| Access review completion | Percentage of confidential data access reviews completed on schedule | 100% |
| Disposal compliance | Percentage of data disposed within retention schedule | > 95% |
| NDA coverage | Percentage of employees and contractors with signed NDAs | 100% |
| Third-party confidentiality | Percentage of vendors with contractual confidentiality obligations | 100% for vendors accessing confidential data |
