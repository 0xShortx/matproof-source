---
title: "SOC 2 Common Criteria (CC1-CC9) Detailed Reference"
source: "AICPA TSP Section 100"
articles: "CC1.1-CC1.5, CC2.1-CC2.3, CC3.1-CC3.4, CC4.1-CC4.2, CC5.1-CC5.3, CC6.1-CC6.8, CC7.1-CC7.5, CC8.1, CC9.1-CC9.2"
framework: "soc2"
category: "standard"
---

# SOC 2 Common Criteria (CC Series) - Detailed Reference

## Overview

The Common Criteria (CC) constitute the Security category of the Trust Service Criteria and are mandatory for every SOC 2 engagement. They are organized into nine groups (CC1-CC9). CC1 through CC5 are derived from the COSO Internal Control - Integrated Framework (2013), while CC6 through CC9 are supplemental criteria specific to the Trust Service Criteria addressing technology controls, system operations, change management, and risk mitigation.

---

## CC1: Control Environment

The Control Environment establishes the foundation for internal control by setting the tone at the top of the organization. It encompasses integrity, ethical values, governance oversight, organizational structure, competence requirements, and accountability mechanisms.

### CC1.1 - Commitment to Integrity and Ethical Values

**Criteria**: The entity demonstrates a commitment to integrity and ethical values.

The organization must establish and communicate standards of conduct that reflect a commitment to integrity and ethical values. These standards must address acceptable business practices, conflicts of interest, and expected behavior. Leadership must model and reinforce these standards.

**Evidence auditors look for**:
- Code of conduct or ethics policy, signed by employees
- Annual ethics training records and completion tracking
- Whistleblower/ethics hotline availability and usage records
- Board or management review of ethical violations
- Disciplinary action records for policy violations
- Vendor/contractor code of conduct requirements
- Conflict of interest disclosure forms

### CC1.2 - Board of Directors Independence and Oversight

**Criteria**: The board of directors demonstrates independence from management and exercises oversight of the development and performance of internal control.

The board (or equivalent governance body such as an audit committee or advisory board) must demonstrate independence from management and actively oversee the entity's internal control system. For smaller organizations without a formal board, an equivalent governance mechanism must exist.

**Evidence auditors look for**:
- Board or audit committee charter
- Board meeting minutes showing discussion of security and risk topics
- Board member independence assessments
- Regular reporting from management to the board on control effectiveness
- Board review and approval of key policies (information security policy, risk management policy)
- Evidence of board-level risk committee or security briefings
- External auditor or advisor engagement by the board

### CC1.3 - Organizational Structure, Authority, and Responsibility

**Criteria**: Management establishes, with board oversight, structures, reporting lines, and appropriate authorities and responsibilities in the pursuit of objectives.

The organization must have a clearly defined organizational structure with appropriate reporting lines. Roles, responsibilities, and authority must be assigned and communicated. This includes security and compliance responsibilities.

**Evidence auditors look for**:
- Organizational chart showing reporting lines
- Documented roles and responsibilities (particularly for security, IT, compliance)
- RACI matrices or responsibility assignment documents
- Job descriptions that include security responsibilities
- Designated security officer or equivalent role
- Delegation of authority documentation
- Evidence that security responsibilities are communicated to all employees

### CC1.4 - Commitment to Competence

**Criteria**: The entity demonstrates a commitment to attract, develop, and retain competent individuals in alignment with objectives.

The organization must hire qualified personnel, provide ongoing training, and evaluate competence. This is particularly important for security-related roles.

**Evidence auditors look for**:
- Job descriptions with qualification requirements
- Background check policies and records
- Security awareness training program and completion records
- Technical training records for IT and security staff
- Performance evaluation processes that include security responsibilities
- Professional development programs
- Certification tracking for security personnel (CISSP, CISA, etc.)
- Onboarding procedures that include security training

### CC1.5 - Accountability for Internal Control

**Criteria**: The entity holds individuals accountable for their internal control responsibilities in the pursuit of objectives.

The organization must establish accountability mechanisms that ensure personnel are responsible for their internal control duties. Performance measures must reflect control responsibilities.

**Evidence auditors look for**:
- Performance evaluations that address security and control responsibilities
- Disciplinary policies for security policy violations
- Management review of control performance metrics
- Incentive structures aligned with control objectives
- Escalation procedures for control deficiencies
- Regular review of access and responsibilities upon role changes

---

## CC2: Communication and Information

Communication and Information criteria address the quality of information used in internal controls and the effectiveness of internal and external communication.

### CC2.1 - Quality Information for Internal Control

**Criteria**: The entity obtains or generates and uses relevant, quality information to support the functioning of internal control.

The organization must ensure that information used for monitoring, decision-making, and control activities is relevant, timely, accurate, and complete.

**Evidence auditors look for**:
- Log management and monitoring policies
- SIEM (Security Information and Event Management) configuration and dashboards
- Data quality procedures for security-relevant data
- Incident reporting mechanisms
- Asset inventory maintained and updated
- Configuration management database (CMDB) or equivalent
- Vulnerability scanning reports and tracking

### CC2.2 - Internal Communication of Control Information

**Criteria**: The entity internally communicates information, including objectives and responsibilities for internal control, necessary to support the functioning of internal control.

The organization must communicate security objectives, policies, and control responsibilities to all relevant internal stakeholders.

**Evidence auditors look for**:
- Information security policy distribution and acknowledgment
- Regular security awareness communications (newsletters, bulletins, Slack channels)
- Security incident communication procedures
- Team meetings where security topics are discussed
- Intranet or knowledge base with security policies and procedures
- New employee orientation materials covering security
- Communication of policy changes to affected personnel

### CC2.3 - External Communication

**Criteria**: The entity communicates with external parties regarding matters affecting the functioning of internal control.

The organization must communicate relevant security information to external parties including customers, regulators, vendors, and auditors. This includes the system description and any commitments made regarding the system.

**Evidence auditors look for**:
- System description document (required for SOC 2 report)
- Customer-facing security documentation (trust center, security whitepaper)
- Incident notification procedures for customers
- Regulatory reporting procedures
- Vendor communication regarding security requirements
- External whistleblower or reporting mechanisms
- Terms of service and privacy policy publication
- Status page or uptime communication mechanisms

---

## CC3: Risk Assessment

Risk Assessment criteria address how the organization identifies, assesses, and manages risks to the achievement of its objectives.

### CC3.1 - Risk Objectives

**Criteria**: The entity specifies objectives with sufficient clarity to enable the identification and assessment of risks relating to objectives.

The organization must define clear security objectives against which risks can be identified and assessed.

**Evidence auditors look for**:
- Documented information security objectives
- Risk appetite and tolerance statements
- Security program charter or mission statement
- Alignment of security objectives with business objectives
- Measurable security goals and KPIs

### CC3.2 - Risk Identification and Analysis

**Criteria**: The entity identifies risks to the achievement of its objectives across the entity and analyzes risks as a basis for determining how the risks should be managed.

The organization must maintain a systematic process for identifying and analyzing risks to its systems and data.

**Evidence auditors look for**:
- Risk assessment methodology documentation
- Risk register (comprehensive list of identified risks)
- Risk scoring or rating methodology (likelihood x impact)
- Regular risk assessment execution (at least annually)
- Risk assessment results and findings
- Threat modeling documentation
- Vulnerability assessment results
- Penetration testing reports
- Risk treatment plans for identified risks

### CC3.3 - Fraud Risk Assessment

**Criteria**: The entity considers the potential for fraud in assessing risks to the achievement of objectives.

The organization must specifically consider fraud risks, including unauthorized access, data manipulation, management override, and social engineering.

**Evidence auditors look for**:
- Fraud risk assessment documentation
- Anti-fraud controls and monitoring
- Segregation of duties policies and implementation
- Privileged access monitoring and review
- Social engineering awareness training
- Background check procedures
- Insider threat program or monitoring
- Management override prevention controls

### CC3.4 - Identification and Assessment of Changes

**Criteria**: The entity identifies and assesses changes that could significantly impact the system of internal control.

The organization must have processes to identify significant changes (regulatory, technological, operational, business) that could affect its control environment.

**Evidence auditors look for**:
- Change impact assessment procedures
- Regulatory change monitoring processes
- Technology change evaluation procedures
- Business change risk assessments (mergers, new products, new markets)
- Periodic reassessment of the control environment after significant changes
- Risk assessment updates triggered by material changes

---

## CC4: Monitoring Activities

Monitoring Activities criteria address how the organization evaluates the effectiveness of its controls on an ongoing basis and remediates deficiencies.

### CC4.1 - Ongoing and Separate Evaluations

**Criteria**: The entity selects, develops, and performs ongoing and/or separate evaluations to ascertain whether the components of internal control are present and functioning.

The organization must continuously monitor the effectiveness of its controls through both ongoing activities and periodic separate assessments.

**Evidence auditors look for**:
- Continuous monitoring tools and dashboards
- Internal audit program and schedule
- Periodic control testing results
- Vulnerability scanning schedules and results
- Penetration testing schedules and results
- Security metrics and KPI tracking
- Management review meetings and minutes
- Self-assessment questionnaires
- Third-party security assessments
- Compliance monitoring tools

### CC4.2 - Communication and Remediation of Deficiencies

**Criteria**: The entity evaluates and communicates internal control deficiencies in a timely manner to those parties responsible for taking corrective action, including senior management and the board of directors, as appropriate.

Control deficiencies must be reported to appropriate levels of management and tracked through remediation.

**Evidence auditors look for**:
- Deficiency tracking system or register
- Remediation plans with owners and target dates
- Escalation procedures for significant deficiencies
- Board or management reporting on control deficiencies
- Evidence of timely remediation
- Root cause analysis for recurring deficiencies
- Audit finding follow-up procedures

---

## CC5: Control Activities

Control Activities criteria address how the organization selects, develops, and deploys controls to mitigate risks.

### CC5.1 - Selection and Development of Control Activities

**Criteria**: The entity selects and develops control activities that contribute to the mitigation of risks to the achievement of objectives to acceptable levels.

The organization must select controls that effectively mitigate identified risks. Controls should be based on the risk assessment and consider factors such as the nature of the risk, the operating environment, and the organization's complexity.

**Evidence auditors look for**:
- Control matrix mapping risks to controls
- Rationale for control selection documented
- Mix of preventive and detective controls
- Control design documentation
- Risk-control alignment evidence

### CC5.2 - Technology General Controls

**Criteria**: The entity also selects and develops general control activities over technology to support the achievement of objectives.

The organization must implement technology general controls (ITGCs) that support the reliable operation of information systems.

**Evidence auditors look for**:
- IT general controls framework documentation
- Application security controls (input validation, output controls)
- Database security configurations
- Network security controls (firewalls, segmentation, IDS/IPS)
- Operating system hardening standards
- Patch management procedures and records
- Backup and recovery procedures
- Technology infrastructure diagrams

### CC5.3 - Deployment Through Policies and Procedures

**Criteria**: The entity deploys control activities through policies that establish what is expected and in procedures that put policies into action.

Controls must be formalized through policies and implemented through documented procedures. Policies must be approved, communicated, and periodically reviewed.

**Evidence auditors look for**:
- Information security policy (approved by management)
- Supporting procedures for each policy area
- Policy review and approval records (at least annual review)
- Policy acknowledgment records from employees
- Procedure documents with step-by-step instructions
- Policy exception process and documentation
- Evidence of policy enforcement

---

## CC6: Logical and Physical Access Controls

CC6 criteria address how the organization restricts logical and physical access to its systems and facilities. This is one of the most heavily tested areas in SOC 2 audits.

### CC6.1 - Security Software, Infrastructure, and Architectures

**Criteria**: The entity implements logical access security software, infrastructure, and architectures over protected information assets to protect them from security events to meet the entity's objectives.

The organization must implement security controls at the infrastructure level to protect information assets.

**Evidence auditors look for**:
- Network architecture diagrams showing security controls
- Firewall configurations and rule reviews
- Intrusion detection/prevention system (IDS/IPS) deployment
- Endpoint protection (EDR/antivirus) deployment records
- Web application firewall (WAF) configuration
- VPN or zero-trust network access configuration
- Cloud security configurations (security groups, NACLs)
- Encryption implementation (TLS, disk encryption)
- Security architecture review documentation

### CC6.2 - User Access Provisioning and Registration

**Criteria**: Prior to issuing system credentials and granting system access, the entity registers and authorizes new internal and external users whose access is administered by the entity. For those users whose access is administered by the entity, user system credentials are removed when user access is no longer authorized.

The organization must have formal processes for granting, modifying, and revoking access.

**Evidence auditors look for**:
- User access request and approval process
- Access provisioning procedures
- Role-based access control (RBAC) documentation
- Evidence of management approval for access grants
- Automated provisioning/deprovisioning workflows
- Unique user identification (no shared accounts)
- Access request forms or ticketing system records

### CC6.3 - Access Authorization and Restrictions

**Criteria**: The entity authorizes, modifies, or removes access to data, software, functions, and other protected information assets based on roles, responsibilities, or the system design and operation, giving consideration to the concepts of least privilege and segregation of duties.

Access must be restricted based on the principle of least privilege and must enforce appropriate segregation of duties.

**Evidence auditors look for**:
- Least privilege policy documentation
- Role definitions and access matrices
- Segregation of duties matrix
- Administrative/privileged access restrictions
- Evidence of access reviews and recertifications (quarterly or semi-annual)
- Access modification records tied to role changes
- Segregation of incompatible duties in critical processes

### CC6.4 - Restriction and Management of Physical Access

**Criteria**: The entity restricts physical access to facilities and protected information assets (for example, data center facilities, backup media storage, and other sensitive locations) to authorized personnel to meet the entity's objectives.

Physical access to facilities housing information assets must be controlled and monitored.

**Evidence auditors look for**:
- Physical access control systems (badge readers, key cards)
- Visitor management procedures and logs
- Data center physical security controls
- CCTV/surveillance monitoring
- Physical access authorization lists
- Server room or data center access logs
- Environmental controls (fire suppression, HVAC, water detection)
- Clean desk policy and enforcement

### CC6.5 - Logical and Physical Access Removal and Deprovisioning

**Criteria**: The entity discontinues logical and physical access credentials before or at the time of a personnel change (such as termination) and reviews and removes access rights as appropriate on a periodic basis.

Access must be promptly removed when no longer needed, particularly upon termination or role change.

**Evidence auditors look for**:
- Termination/offboarding procedures including access revocation
- Timely deprovisioning evidence (within 24 hours of termination)
- Periodic access reviews (at least quarterly for privileged access)
- Access recertification campaigns and results
- Dormant account identification and removal
- Integration between HR systems and access management
- Evidence of access removal tied to HR termination records

### CC6.6 - Protection Against External and Internal Threats

**Criteria**: The entity implements controls to prevent or detect and act upon the introduction of unauthorized or malicious software to meet the entity's objectives.

The organization must protect systems against malware, unauthorized software, and other threat vectors.

**Evidence auditors look for**:
- Endpoint protection/EDR deployment and management
- Malware detection and response procedures
- Email security controls (spam filtering, phishing protection)
- Software installation restrictions (application whitelisting)
- Removable media policies
- Security incident response for malware events
- Regular malware scan results
- Browser security controls

### CC6.7 - Transmission Security

**Criteria**: The entity restricts the transmission, movement, and removal of information to authorized internal and external users and processes, and protects it during transmission, movement, or removal to meet the entity's objectives.

Data in transit must be protected through encryption and other controls.

**Evidence auditors look for**:
- Encryption in transit policies (TLS 1.2+ required)
- SSL/TLS certificate management
- Secure file transfer mechanisms (SFTP, SCP, encrypted email)
- Data transfer agreements with third parties
- VPN or encrypted tunnel configurations
- API security controls (authentication, encryption)
- Email encryption capabilities (S/MIME, PGP for sensitive data)
- Mobile device encryption requirements

### CC6.8 - Prevention of Unauthorized Software and Malicious Activities

**Criteria**: The entity implements controls to prevent or detect and act upon the introduction of unauthorized or malicious software to meet the entity's objectives.

This criterion reinforces CC6.6 with emphasis on controlling the software environment and preventing unauthorized changes.

**Evidence auditors look for**:
- Software inventory management
- Authorized software lists
- Application whitelisting/control
- Mobile device management (MDM) policies
- Container security and image scanning
- Code signing requirements
- Vulnerability management program

---

## CC7: System Operations

CC7 criteria address how the organization monitors, detects, and responds to system and security events.

### CC7.1 - Detection of Changes and Anomalies

**Criteria**: To meet its objectives, the entity uses detection and monitoring procedures to identify (1) changes to configurations that result in the introduction of new vulnerabilities, and (2) susceptibilities to newly discovered vulnerabilities.

The organization must continuously monitor for vulnerabilities and configuration changes that could introduce security risks.

**Evidence auditors look for**:
- Vulnerability scanning tools and schedules (at least quarterly, preferably continuous)
- Vulnerability scan results and remediation tracking
- Configuration monitoring and change detection tools
- Threat intelligence feeds and monitoring
- Penetration testing (at least annual)
- Cloud configuration monitoring (CSPM tools)
- Container and image vulnerability scanning

### CC7.2 - Monitoring for Anomalous Activities

**Criteria**: The entity monitors system components and the operation of those components for anomalies that are indicative of malicious acts, natural disasters, and errors affecting the entity's ability to meet its objectives; anomalies are analyzed to determine whether they represent security events.

The organization must monitor for and analyze anomalous activities across its systems.

**Evidence auditors look for**:
- SIEM deployment and configuration
- Log collection from critical systems (servers, databases, applications, network devices)
- Alert rules and thresholds
- Security monitoring dashboards
- 24/7 monitoring capability (in-house SOC or MSSP)
- Alert triage and investigation procedures
- Anomaly detection tools and results
- User behavior analytics (UBA) implementation

### CC7.3 - Security Incident Response

**Criteria**: The entity evaluates security events to determine whether they could or have resulted in a failure of the entity to meet its objectives (security incidents) and, if so, takes actions to prevent or address such failures.

Security events must be evaluated and, when they constitute incidents, must be managed through a formal incident response process.

**Evidence auditors look for**:
- Incident response plan (IRP) documentation
- Incident classification and severity definitions
- Incident response team roles and responsibilities
- Incident response procedures (containment, eradication, recovery)
- Incident communication procedures (internal and external)
- Incident response testing or tabletop exercises (at least annual)
- Post-incident review process
- Incident tracking and metrics

### CC7.4 - Incident Response and Recovery

**Criteria**: The entity responds to identified security incidents by executing a defined incident response program to understand, contain, remediate, and communicate security incidents, as appropriate.

Once a security incident is confirmed, the organization must execute its incident response procedures through the full incident lifecycle.

**Evidence auditors look for**:
- Evidence of incident response execution (incident tickets, timelines)
- Containment actions taken during incidents
- Eradication and recovery procedures followed
- Communication logs during incidents (to management, customers, regulators)
- Forensic investigation capabilities and records
- Incident severity escalation evidence
- Customer notification records (when applicable)
- Regulatory notification records (when applicable)

### CC7.5 - Recovery from Incidents

**Criteria**: The entity identifies, develops, and implements activities to recover from identified security incidents.

The organization must have capabilities to recover systems and data after security incidents.

**Evidence auditors look for**:
- Recovery procedures and runbooks
- Backup verification and restoration testing
- Disaster recovery procedures for security incidents
- Post-incident review and lessons learned documentation
- Root cause analysis reports
- Remediation action tracking
- Recovery time and recovery point objectives (RTO/RPO) documentation
- Evidence of improvements implemented after incidents

---

## CC8: Change Management

CC8 addresses how the organization manages changes to its information systems to ensure that security is maintained.

### CC8.1 - Changes to Infrastructure, Data, Software, and Procedures

**Criteria**: The entity authorizes, designs, develops or acquires, configures, documents, tests, approves, and implements changes to infrastructure, data, software, and procedures to meet its objectives.

All changes to the system environment must go through a formal change management process that includes authorization, testing, approval, and documentation.

**Evidence auditors look for**:
- Change management policy and procedures
- Change request and approval workflow (ticketing system)
- Change advisory board (CAB) or equivalent review process
- Change testing procedures and results
- Separation of development, testing, and production environments
- Code review procedures and records
- Deployment procedures and rollback plans
- Emergency change procedures
- Change logs and audit trails
- Version control system usage (Git)
- Automated testing (CI/CD pipeline) records
- Post-implementation review procedures
- Developer access restrictions to production environments

---

## CC9: Risk Mitigation

CC9 criteria address how the organization mitigates risks through vendor management and additional risk mitigation activities.

### CC9.1 - Vendor and Business Partner Risk Management

**Criteria**: The entity identifies, selects, and develops risk mitigation activities for risks arising from potential business disruptions and the use of vendors and business partners.

The organization must manage risks associated with third-party vendors, service providers, and business partners.

**Evidence auditors look for**:
- Vendor management policy and procedures
- Vendor risk assessment process and documentation
- Vendor security questionnaires or assessments
- Review of vendor SOC reports or equivalent certifications
- Vendor contracts with security requirements and SLAs
- Ongoing vendor monitoring procedures
- Vendor inventory/register
- Critical vendor identification and enhanced monitoring
- Fourth-party risk considerations
- Vendor incident notification requirements
- Annual vendor risk reassessment evidence

### CC9.2 - Additional Risk Mitigation

**Criteria**: The entity assesses and manages risks associated with vendors and business partners.

This criterion extends CC9.1 to address risk mitigation activities beyond vendor management, including insurance, business continuity planning, and other risk transfer or acceptance mechanisms.

**Evidence auditors look for**:
- Risk treatment decisions documentation (accept, mitigate, transfer, avoid)
- Cyber insurance policies
- Business continuity plans
- Risk acceptance documentation with management sign-off
- Risk transfer agreements
- Contractual risk allocation
- Insurance coverage review (at least annual)
- Residual risk documentation and acceptance

---

## Cross-Cutting Considerations

### Points of Focus

Each criterion has associated "points of focus" that provide additional guidance on how to satisfy the criterion. Points of focus are not additional criteria but rather illustrative considerations. Auditors may reference points of focus when evaluating whether a criterion is met, but organizations do not need to address every point of focus explicitly.

### Complementary and Overlapping Controls

Many controls satisfy multiple criteria simultaneously. For example:
- An access review process addresses CC6.2, CC6.3, and CC6.5
- Security awareness training addresses CC1.4, CC2.2, and CC6.6
- A risk assessment addresses CC3.1, CC3.2, CC3.3, and CC3.4

Organizations should map each control to all criteria it supports to demonstrate comprehensive coverage and avoid redundant control implementation.

### Scalability

The Common Criteria are designed to be scalable. Smaller organizations may implement less formal controls (e.g., a small management team instead of a formal board) as long as the intent of the criteria is met. Auditors evaluate controls in the context of the organization's size, complexity, and nature of operations.
