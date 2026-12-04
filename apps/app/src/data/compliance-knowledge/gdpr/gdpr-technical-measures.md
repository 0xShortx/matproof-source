---
title: "GDPR Technical and Organisational Measures"
source: "Regulation (EU) 2016/679"
articles: "25, 32, 33-35"
framework: "gdpr"
category: "regulation"
---

# GDPR Technical and Organisational Measures

## Article 25 - Data Protection by Design and by Default (Detailed)

### Data Protection by Design

The controller shall, both at the time of the determination of the means for processing and at the time of the processing itself, implement appropriate technical and organisational measures, such as pseudonymisation, which are designed to implement data-protection principles, such as data minimisation, in an effective manner and to integrate the necessary safeguards into the processing.

**Key measures for data protection by design:**

**Pseudonymisation:**
- Replace identifying fields with artificial identifiers
- Store the mapping separately under strict access controls
- Reduces risk in case of unauthorised access
- GDPR explicitly encourages pseudonymisation as a safeguard (Recital 28, 29)

**Encryption:**
- Encrypt personal data at rest and in transit
- Use industry-standard algorithms (AES-256, TLS 1.2+)
- Implement proper key management
- Encryption can exempt controllers from breach notification to data subjects (Art. 34(3)(a))

**Data minimisation by design:**
- Collect only the personal data strictly necessary for the stated purpose
- Implement data fields that cannot store more than what is needed
- Default form fields to minimal collection
- Automatically delete or anonymise data when no longer needed

**Access controls by design:**
- Role-based access control (RBAC) limiting access to personal data
- Principle of least privilege
- Segregation of duties for sensitive processing
- Audit trails for access to personal data

**Privacy by design principles (Cavoukian):**
1. Proactive not reactive; preventative not remedial
2. Privacy as the default setting
3. Privacy embedded into design
4. Full functionality - positive-sum, not zero-sum
5. End-to-end security - full lifecycle protection
6. Visibility and transparency - keep it open
7. Respect for user privacy - keep it user-centric

### Data Protection by Default

The controller shall implement appropriate technical and organisational measures for ensuring that, by default:
- Only personal data which are necessary for each specific purpose are processed
- Data are not made accessible without the individual's intervention to an indefinite number of persons
- The amount of data collected is minimised
- The extent of processing is minimised
- The period of storage is minimised
- Accessibility is minimised

**Practical implementation:**
- Social media profiles set to private by default
- Marketing preferences set to opt-out by default
- Data sharing with third parties disabled by default
- Location tracking disabled by default
- Data retention periods set to minimum necessary by default
- Search engine indexing of personal profiles disabled by default

## Article 32 - Security of Processing (Detailed)

### Appropriate Technical Measures

The controller and processor must implement technical measures appropriate to the risk:

**Pseudonymisation and encryption (Art. 32(1)(a)):**
- Database-level encryption (transparent data encryption)
- Column-level encryption for sensitive personal data
- Transport layer security (TLS 1.2+) for data in transit
- End-to-end encryption for sensitive communications
- Pseudonymisation of datasets used for analytics or testing

**Confidentiality, integrity, availability and resilience (Art. 32(1)(b)):**

*Confidentiality:*
- Access control mechanisms (authentication, authorisation)
- Network segmentation and firewall rules
- Data loss prevention (DLP) tools
- Encryption of portable devices and media
- Confidentiality agreements for personnel

*Integrity:*
- Input validation and sanitisation
- Checksums and hash verification
- Version control for data and configurations
- Database transaction integrity (ACID compliance)
- Change management procedures

*Availability:*
- Redundant systems and failover mechanisms
- Load balancing and auto-scaling
- Regular backups with tested restoration procedures
- Disaster recovery planning
- DDoS protection

*Resilience:*
- Business continuity plans
- Incident response procedures
- Regular security testing (penetration testing, vulnerability scanning)
- Capacity planning
- Fault-tolerant architecture

**Restore availability and access (Art. 32(1)(c)):**
- Backup procedures with defined RPO (Recovery Point Objective) and RTO (Recovery Time Objective)
- Tested disaster recovery procedures
- Data recovery capabilities
- Incident response playbooks

**Regular testing, assessing and evaluating (Art. 32(1)(d)):**
- Penetration testing (at least annually)
- Vulnerability assessments (quarterly or continuous)
- Security audits (internal and external)
- Tabletop exercises for incident response
- Review of security policies and procedures
- Assessment of processor security measures

### Appropriate Organisational Measures

- Information security policies aligned with GDPR requirements
- Security awareness training for all employees processing personal data
- Clear roles and responsibilities for data protection
- Incident response procedures and team
- Vendor/processor assessment and monitoring procedures
- Data classification policies
- Clean desk and clear screen policies
- Background checks for employees with access to sensitive data
- Regular management review of security measures

### Risk-Based Approach

In assessing the appropriate level of security, account shall be taken in particular of:
- The risks that are presented by processing (especially from accidental or unlawful destruction, loss, alteration, unauthorised disclosure of, or access to personal data)
- The state of the art and costs of implementation
- The nature, scope, context and purposes of processing
- The risk of varying likelihood and severity for the rights and freedoms of natural persons

## Article 35 - Data Protection Impact Assessment (Detailed)

### When a DPIA is Required

A DPIA is required where processing is **likely to result in a high risk** to the rights and freedoms of natural persons. This is particularly the case for:

1. **Systematic and extensive evaluation** of personal aspects based on automated processing, including profiling, on which decisions that produce legal effects or similarly significantly affect the data subject are based
2. **Processing on a large scale** of special categories of data (Art. 9) or personal data relating to criminal convictions and offences (Art. 10)
3. **Systematic monitoring** of a publicly accessible area on a large scale

**Additional triggers identified by supervisory authorities (WP248 guidelines):**
- Evaluation or scoring (including profiling and predicting)
- Automated decision-making with legal or similar significant effect
- Systematic monitoring
- Sensitive data or data of a highly personal nature
- Data processed on a large scale
- Matching or combining datasets
- Data concerning vulnerable data subjects (children, employees, patients)
- Innovative use or applying new technological or organisational solutions
- When processing itself prevents data subjects from exercising a right or using a service or contract

As a rule of thumb, if processing meets two or more of the above criteria, a DPIA should be conducted.

### DPIA Content Requirements

The DPIA shall contain at least:

1. **Systematic description** of the envisaged processing operations and the purposes, including legitimate interest pursued by the controller where applicable
2. **Assessment of necessity and proportionality** of the processing in relation to the purposes
3. **Assessment of the risks** to the rights and freedoms of data subjects
4. **Measures envisaged** to address the risks, including safeguards, security measures and mechanisms to ensure the protection of personal data and demonstrate compliance with the GDPR

### DPIA Process

1. **Identify the need for a DPIA** - Screening assessment against criteria
2. **Describe the processing** - Purposes, nature, scope, context, data flows, recipients, retention
3. **Assess necessity and proportionality** - Is the processing necessary? Are there less intrusive alternatives?
4. **Identify and assess risks** - What could go wrong? What is the likelihood and severity of harm?
5. **Identify measures to mitigate risks** - Technical and organisational safeguards
6. **Consult the DPO** - The controller shall seek the advice of the DPO (Art. 35(2))
7. **Document the assessment** - Record the DPIA and its outcomes
8. **Review and update** - DPIAs should be reviewed when there is a change in the risk presented by processing operations

### Prior Consultation (Art. 36)

If the DPIA indicates that processing would result in a high risk in the absence of measures taken by the controller to mitigate the risk, the controller shall consult the supervisory authority. The authority shall provide written advice within 8 weeks (extendable by 6 weeks).

## Articles 33-34 - Breach Notification (Detailed)

### 72-Hour Notification to Supervisory Authority (Art. 33)

**Trigger:** Any personal data breach, unless the breach is unlikely to result in a risk to the rights and freedoms of natural persons.

**Timeline:** Without undue delay and, where feasible, not later than 72 hours after having become aware of the breach. If delayed beyond 72 hours, reasons for the delay must be provided.

**Content of notification:**
- Nature of the breach (categories and approximate number of data subjects and records affected)
- Name and contact details of the DPO or other contact point
- Description of the likely consequences
- Description of measures taken or proposed to address the breach, including measures to mitigate its possible adverse effects

**Phase notification:** Where it is not possible to provide the information at the same time, information may be provided in phases without undue further delay.

### Notification to Data Subjects (Art. 34)

**Trigger:** When the breach is likely to result in a **high risk** to the rights and freedoms of natural persons.

**Content:** Communicated in clear and plain language: nature of breach, DPO contact, likely consequences, measures taken.

**Exemptions from notification to data subjects:**
- The controller has implemented appropriate technical and organisational protection measures (particularly encryption) that render the data unintelligible to any person not authorised to access it
- The controller has taken subsequent measures ensuring that the high risk is no longer likely to materialise
- It would involve disproportionate effort (in which case a public communication or similar measure shall be used)

### Breach Register

The controller shall document any personal data breaches comprising:
- The facts relating to the breach
- Its effects
- The remedial action taken

This documentation shall enable the supervisory authority to verify compliance. All breaches must be recorded, not just those that are notified to the authority.

### Processor Obligation

The processor shall notify the controller without undue delay after becoming aware of a personal data breach. There is no specific timeframe in the GDPR for processor-to-controller notification, but "without undue delay" is interpreted strictly, and data processing agreements typically specify timelines (commonly 24-48 hours).
