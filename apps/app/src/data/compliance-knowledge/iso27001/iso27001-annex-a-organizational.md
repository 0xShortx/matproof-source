---
title: "ISO 27001:2022 Annex A - Organizational Controls (A.5)"
source: "ISO/IEC 27001:2022"
articles: "Annex A.5"
framework: "iso27001"
category: "standard"
---

# ISO/IEC 27001:2022 Annex A - Organizational Controls (A.5)

Annex A.5 contains 37 organizational controls that address information security through policies, procedures, and organizational measures. These controls form the governance foundation of the ISMS.

---

## A.5.1 Policies for Information Security

**Control:** Information security policy and topic-specific policies shall be defined, approved by management, published, communicated to and acknowledged by relevant personnel and relevant interested parties, and reviewed at planned intervals or if significant changes occur.

**Implementation guidance:** Establish a top-level information security policy approved by top management. Develop topic-specific policies addressing areas such as access control, physical security, asset management, information transfer, endpoint security, cryptography, network security, incident management, backup, and compliance. Policies should be tailored to the needs of target groups. Review policies at planned intervals (at least annually) or when significant changes occur.

---

## A.5.2 Information Security Roles and Responsibilities

**Control:** Information security roles and responsibilities shall be defined and allocated.

**Implementation guidance:** Allocate responsibilities for protection of individual assets and for carrying out specific information security processes. Define responsibilities for information security risk management activities. Supplement asset-specific responsibilities with site-specific responsibilities where needed. Individuals with allocated responsibilities may delegate security tasks but remain accountable.

---

## A.5.3 Segregation of Duties

**Control:** Conflicting duties and conflicting areas of responsibility shall be segregated.

**Implementation guidance:** Ensure no single person can access, modify, or use assets without authorization or detection. Separate the initiation of an event from its authorization. Consider the risk of collusion when designing segregation controls. In small organizations where segregation is difficult, implement compensating controls such as monitoring, audit trails, and management supervision.

---

## A.5.4 Management Responsibilities

**Control:** Management shall require all personnel to apply information security in accordance with the established information security policy, topic-specific policies and procedures of the organization.

**Implementation guidance:** Management shall ensure personnel are aware of their information security roles and responsibilities before being granted access to information. Provide guidelines defining expected information security behaviour, including acceptable use, classification handling, and incident reporting. Ensure personnel have the necessary competence and are appropriately motivated and resourced.

---

## A.5.5 Contact with Authorities

**Control:** The organization shall establish and maintain contact with relevant authorities.

**Implementation guidance:** Maintain procedures specifying when and by whom authorities should be contacted (e.g., law enforcement, regulatory bodies, fire departments, supervisory authorities). Consider maintaining these contacts as part of incident management and business continuity planning. Contacts with authorities can also be used to facilitate understanding of current and future expectations.

---

## A.5.6 Contact with Special Interest Groups

**Control:** The organization shall establish and maintain contact with special interest groups or other specialist security forums and professional associations.

**Implementation guidance:** Participate in special interest groups or forums to improve knowledge of best practices, receive early warnings of alerts and vulnerabilities, gain access to specialist information security advice, and share threat intelligence. Examples include ISACs, CERTs, industry security groups, and professional associations.

---

## A.5.7 Threat Intelligence

**Control:** Information relating to information security threats shall be collected and analysed to produce threat intelligence.

**Implementation guidance:** This is a new control in the 2022 version. Collect threat information from multiple sources (government agencies, vendors, industry groups, open-source intelligence). Analyse threats to determine relevance to the organization. Integrate threat intelligence into risk management processes. Classify threat intelligence into strategic (high-level trends), tactical (TTPs), and operational (specific attack indicators) levels. Share relevant intelligence with appropriate personnel and use it to inform security architecture, detection capabilities, and incident response.

---

## A.5.8 Information Security in Project Management

**Control:** Information security shall be integrated into project management.

**Implementation guidance:** Integrate information security into all types of projects, regardless of project type. Ensure project methods include information security requirements, risk assessments early in the project lifecycle, and security reviews at appropriate milestones. Address information security in project objectives, risk identification, and resource planning.

---

## A.5.9 Inventory of Information and Other Associated Assets

**Control:** An inventory of information and other associated assets, including owners, shall be developed and maintained.

**Implementation guidance:** Identify and document information assets, software, hardware, services, people, and intangible assets. Assign ownership for each asset. Maintain the inventory accurately and keep it consistent with other inventories. Establish criteria for what constitutes an asset requiring inventory tracking.

---

## A.5.10 Acceptable Use of Information and Other Associated Assets

**Control:** Rules for the acceptable use of information and other associated assets shall be identified, documented and implemented.

**Implementation guidance:** Personnel and external party users shall be made aware of the information security requirements for use of organizational assets. Define acceptable use policies covering internet use, email use, mobile devices, social media, and other technology. Include restrictions on copying, storing, and sharing of information.

---

## A.5.11 Return of Assets

**Control:** Personnel and other interested parties as appropriate shall return all the organization's assets in their possession upon change or termination of their employment, contract or agreement.

**Implementation guidance:** Formalize the return process as part of termination/change procedures. Include physical assets (laptops, tokens, keys, badges) and electronic information. Where personnel use personal equipment, ensure organizational information is transferred and securely deleted. Document and track asset return.

---

## A.5.12 Classification of Information

**Control:** Information shall be classified according to the information security needs of the organization based on confidentiality, integrity, availability and relevant interested party requirements.

**Implementation guidance:** Define a classification scheme (e.g., Public, Internal, Confidential, Restricted). Base classification on business value, sensitivity, and criticality. Assign classification responsibility to the information owner. Review classifications periodically. Ensure the scheme aligns with access control policies.

---

## A.5.13 Labelling of Information

**Control:** An appropriate set of procedures for information labelling shall be developed and implemented in accordance with the information classification scheme adopted by the organization.

**Implementation guidance:** Label information in both physical and electronic formats. Apply labels to documents, emails, storage media, and system outputs. Ensure labelling procedures cover information in all states (storage, transmission, processing). Train personnel on labelling requirements.

---

## A.5.14 Information Transfer

**Control:** Information transfer rules, procedures, or agreements shall be in place for all types of transfer facilities within the organization and between the organization and other parties.

**Implementation guidance:** Establish policies and procedures for information transfer using electronic communications, physical media transfer, and verbal communication. Include measures to protect transferred information from interception, copying, modification, mis-routing, and destruction. Consider the use of encryption, digital signatures, and secure protocols. Establish agreements for information transfer with external parties.

---

## A.5.15 Access Control

**Control:** Rules to control physical and logical access to information and other associated assets shall be established and implemented based on business and information security requirements.

**Implementation guidance:** Define an access control policy addressing business requirements, least privilege principle, need-to-know basis, and segregation of duties. Cover both physical and logical access. Implement role-based access control where practical. Regularly review access rights. Address access for all types of users including employees, contractors, and third parties.

---

## A.5.16 Identity Management

**Control:** The full life cycle of identities shall be managed.

**Implementation guidance:** Establish a process for identity lifecycle management including provisioning, modification, and deprovisioning. Ensure unique identification of individuals. Manage identities for all types of entities (employees, contractors, system accounts, service accounts). Implement processes for timely deactivation or removal of identities when no longer required.

---

## A.5.17 Authentication Information

**Control:** Allocation and management of authentication information shall be controlled by a management process including advising personnel on appropriate handling of authentication information.

**Implementation guidance:** Control the allocation of authentication information (passwords, tokens, certificates, biometric data). Enforce password policies including complexity, length, and expiration. Implement multi-factor authentication for sensitive systems. Ensure authentication information is not shared. Protect authentication information in storage and transmission.

---

## A.5.18 Access Rights

**Control:** Access rights to information and other associated assets shall be provisioned, reviewed, modified and removed in accordance with the organization's topic-specific policy on and rules for access control.

**Implementation guidance:** Implement formal access provisioning procedures. Ensure access rights are authorized by asset owners. Conduct regular access rights reviews (at least annually for privileged access). Remove or adjust access rights promptly upon role changes or termination. Maintain audit logs of access right changes.

---

## A.5.19 Information Security in Supplier Relationships

**Control:** Processes and procedures shall be defined and implemented to manage the information security risks associated with the use of supplier's products or services.

**Implementation guidance:** Identify and assess the information security risks associated with supplier access, products, and services. Establish information security requirements for suppliers. Include information security requirements in supplier selection criteria and contractual agreements.

---

## A.5.20 Addressing Information Security Within Supplier Agreements

**Control:** Relevant information security requirements shall be established and agreed with each supplier based on the type of supplier relationship.

**Implementation guidance:** Include in supplier agreements: description of information to be accessed, information classification handling, legal and regulatory requirements, incident notification obligations, right-to-audit clauses, sub-contracting constraints, security requirements for personnel, and exit/transition requirements.

---

## A.5.21 Managing Information Security in the ICT Supply Chain

**Control:** Processes and procedures shall be defined and implemented to manage the information security risks associated with the ICT products and services supply chain.

**Implementation guidance:** Identify and manage risks throughout the ICT supply chain. Require suppliers to propagate security practices throughout the supply chain. Implement verification of ICT component integrity. Monitor for and respond to supply chain vulnerabilities. Address risks of counterfeit, tampered, or compromised components.

---

## A.5.22 Monitoring, Review and Change Management of Supplier Services

**Control:** The organization shall regularly monitor, review, evaluate and manage change in supplier information security practices and service delivery.

**Implementation guidance:** Monitor supplier service levels and security performance. Review supplier audit reports and certifications. Manage changes to supplier services, including changes to policies, procedures, controls, and service levels. Respond to supplier security incidents. Conduct periodic supplier assessments.

---

## A.5.23 Information Security for Use of Cloud Services

**Control:** Processes for acquisition, use, management and exit from cloud services shall be established in accordance with the organization's information security requirements.

**Implementation guidance:** This is a new control in the 2022 version. Define cloud security policies addressing data location, multi-tenancy risks, shared responsibility models, exit strategy, and data portability. Assess cloud provider security capabilities. Establish contractual agreements covering data protection, incident notification, audit rights, and compliance requirements. Monitor cloud service security and performance. Plan for cloud service migration or termination.

---

## A.5.24 Information Security Incident Management Planning and Preparation

**Control:** The organization shall plan and prepare for managing information security incidents by defining, establishing and communicating information security incident management processes, roles and responsibilities.

**Implementation guidance:** Establish an incident response plan with clear roles, responsibilities, and procedures. Define incident classification and severity levels. Establish communication channels and escalation paths. Prepare incident response tools and resources. Conduct regular incident response exercises and drills.

---

## A.5.25 Assessment and Decision on Information Security Events

**Control:** The organization shall assess information security events and decide if they are to be categorized as information security incidents.

**Implementation guidance:** Establish criteria for assessing and categorizing security events. Implement triage processes to determine the nature and severity of events. Assign responsibility for event assessment. Document assessment decisions and escalation criteria.

---

## A.5.26 Response to Information Security Incidents

**Control:** Information security incidents shall be responded to in accordance with the documented procedures.

**Implementation guidance:** Respond to incidents according to documented procedures. Contain and eradicate the incident. Collect and preserve evidence. Notify relevant internal and external parties. Coordinate response activities. Document all response actions taken.

---

## A.5.27 Learning from Information Security Incidents

**Control:** Knowledge gained from information security incidents shall be used to strengthen and improve the information security controls.

**Implementation guidance:** Conduct post-incident reviews to identify root causes, lessons learned, and areas for improvement. Update risk assessments, controls, policies, and procedures based on incident findings. Share lessons learned across the organization. Track and trend incident data to identify systemic issues.

---

## A.5.28 Collection of Evidence

**Control:** The organization shall establish and implement procedures for the identification, collection, acquisition and preservation of evidence related to information security events.

**Implementation guidance:** Develop forensic evidence procedures compliant with applicable legal and regulatory requirements. Ensure chain of custody is maintained. Train personnel on evidence handling. Preserve evidence integrity for potential legal proceedings.

---

## A.5.29 Information Security During Disruption

**Control:** The organization shall plan how to maintain information security at an appropriate level during disruption.

**Implementation guidance:** Identify information security requirements that apply during disruption scenarios. Integrate information security into business continuity plans. Ensure security controls remain operational during disruption or establish compensating controls. Test information security during disruption scenarios.

---

## A.5.30 ICT Readiness for Business Continuity

**Control:** ICT readiness shall be planned, implemented, maintained and tested based on business continuity objectives and ICT continuity requirements.

**Implementation guidance:** This is a new control in the 2022 version. Conduct business impact analysis to determine ICT continuity requirements. Establish recovery time objectives (RTO) and recovery point objectives (RPO). Develop and maintain ICT continuity plans. Test ICT continuity arrangements regularly. Ensure redundancy and failover capabilities are in place.

---

## A.5.31 Legal, Statutory, Regulatory and Contractual Requirements

**Control:** Legal, statutory, regulatory and contractual requirements relevant to information security and the organization's approach to meet these requirements shall be identified, documented and kept up to date.

**Implementation guidance:** Identify all applicable legal and regulatory requirements. Document compliance obligations and the approach to meeting them. Assign responsibility for monitoring legal and regulatory changes. Review compliance status regularly. Seek legal advice when needed.

---

## A.5.32 Intellectual Property Rights

**Control:** The organization shall implement appropriate procedures to protect intellectual property rights.

**Implementation guidance:** Identify intellectual property rights applicable to information and software. Establish procedures to ensure compliance with software licensing. Maintain records of intellectual property assets. Implement controls to prevent unauthorized copying of proprietary material.

---

## A.5.33 Protection of Records

**Control:** Records shall be protected from loss, destruction, falsification, unauthorized access and unauthorized release.

**Implementation guidance:** Classify records according to retention requirements. Implement storage, handling, and disposal procedures. Ensure records are retrievable within required timeframes. Protect records against unauthorized modification. Comply with legal and regulatory retention requirements.

---

## A.5.34 Privacy and Protection of PII

**Control:** The organization shall identify and meet the requirements regarding the preservation of privacy and protection of PII as applicable according to applicable laws and regulations and contractual requirements.

**Implementation guidance:** Identify applicable privacy legislation (GDPR, CCPA, etc.). Appoint a data protection officer where required. Implement privacy impact assessments. Establish procedures for handling data subject rights requests. Ensure PII processing has a lawful basis.

---

## A.5.35 Independent Review of Information Security

**Control:** The organization's approach to managing information security and its implementation including people, processes and technologies shall be reviewed independently at planned intervals, or when significant changes occur.

**Implementation guidance:** Conduct independent reviews at planned intervals (at least annually). Reviews can be performed by internal audit, external auditors, or independent third parties. Cover the information security policy, controls, and their implementation. Report results to management and record findings.

---

## A.5.36 Compliance with Policies, Rules and Standards for Information Security

**Control:** Compliance with the organization's information security policy, topic-specific policies, rules and standards shall be regularly reviewed.

**Implementation guidance:** Managers shall regularly review compliance within their area of responsibility. Implement technical compliance checking tools where appropriate. Record compliance review results and corrective actions. Report significant non-compliance to management.

---

## A.5.37 Documented Operating Procedures

**Control:** Operating procedures for information processing facilities shall be documented and made available to personnel who need them.

**Implementation guidance:** Document operating procedures for activities associated with information processing and communication facilities. Include procedures for system startup and shutdown, backup, equipment maintenance, media handling, computer room management, and mail handling. Review procedures regularly and update as needed. Control changes to procedures through formal change management.
