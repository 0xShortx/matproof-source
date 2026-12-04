---
title: "ISO 27001:2022 Annex A - Technological Controls (A.8)"
source: "ISO/IEC 27001:2022"
articles: "Annex A.8"
framework: "iso27001"
category: "standard"
---

# ISO/IEC 27001:2022 Annex A - Technological Controls (A.8)

Annex A.8 contains 34 technological controls addressing the technical measures for protecting information systems, networks, and data. These controls represent the technical implementation layer of the ISMS.

---

## A.8.1 User Endpoint Devices

**Control:** Information stored on, processed by or accessible via user endpoint devices shall be protected.

**Implementation guidance:** Implement a topic-specific policy for endpoint device management covering device registration and configuration, software installation restrictions, patch management, encryption requirements, malware protection, remote wipe capabilities, backup procedures, and acceptable use in public places. Address BYOD (Bring Your Own Device) scenarios with appropriate separation of personal and business data.

**Typical implementation evidence:** Endpoint management policy, MDM (Mobile Device Management) configuration records, device inventory, encryption status reports, endpoint security agent deployment records.

---

## A.8.2 Privileged Access Rights

**Control:** The allocation and use of privileged access rights shall be restricted and managed.

**Implementation guidance:** Implement a formal authorization process for privileged access. Allocate privileged access rights on a need-to-use basis and on an event-by-event basis. Maintain a record of all privileged access granted. Require stronger authentication for privileged accounts. Regularly review privileged access rights (more frequently than standard access). Implement privileged access management (PAM) solutions where appropriate. Separate privileged accounts from standard user accounts. Log and monitor all privileged access activity.

**Typical implementation evidence:** Privileged access policy, PAM tool records, privileged access request and approval records, regular review logs, privileged session recordings, separate admin account inventories.

---

## A.8.3 Information Access Restriction

**Control:** Access to information and other associated assets shall be restricted in accordance with the established topic-specific policy on access control.

**Implementation guidance:** Implement access control mechanisms based on the principle of least privilege and need-to-know. Control access to application functions, data, and system utilities. Implement role-based access control (RBAC). Restrict access to sensitive data within applications. Control access to output information, ensuring only authorized personnel can access it.

**Typical implementation evidence:** Access control matrices, RBAC configuration records, application access control settings, data access restriction configurations, access review records.

---

## A.8.4 Access to Source Code

**Control:** Read and write access to source code, development tools and software libraries shall be appropriately managed.

**Implementation guidance:** Control access to source code repositories. Implement version control systems with appropriate access controls. Restrict write access to source code based on roles. Maintain audit logs of source code access. Protect source code from unauthorized modification. Control access to development tools and compilers in production environments.

**Typical implementation evidence:** Source code repository access controls, version control system logs, code review processes, access permissions for repositories, separation of development tools from production.

---

## A.8.5 Secure Authentication

**Control:** Secure authentication technologies and procedures shall be established and implemented based on information access restrictions and the topic-specific policy on access control.

**Implementation guidance:** Implement authentication mechanisms appropriate to the sensitivity of the system. Use multi-factor authentication (MFA) for remote access, privileged access, and access to sensitive systems. Enforce password complexity requirements. Implement account lockout after failed authentication attempts. Protect authentication information in transit and at rest. Consider passwordless authentication methods where appropriate. Implement single sign-on (SSO) to reduce authentication fatigue.

**Typical implementation evidence:** Authentication policy, MFA deployment records, password policy configurations, account lockout settings, SSO configurations, authentication log reviews.

---

## A.8.6 Capacity Management

**Control:** The use of resources shall be monitored and adjusted in line with current and expected capacity requirements.

**Implementation guidance:** Monitor system resource usage (CPU, memory, storage, bandwidth). Implement capacity planning processes. Set thresholds and alerts for capacity utilization. Project future capacity requirements based on business growth. Ensure adequate capacity to maintain system availability and performance. Conduct regular capacity reviews and adjust resources proactively.

**Typical implementation evidence:** Capacity monitoring dashboards, capacity planning reports, threshold alert configurations, resource utilization trends, capacity review records.

---

## A.8.7 Protection Against Malware

**Control:** Protection against malware shall be implemented and supported by appropriate user awareness.

**Implementation guidance:** Deploy anti-malware solutions on all relevant systems. Implement real-time scanning and scheduled full scans. Keep malware signatures and detection engines up to date. Implement application whitelisting where appropriate. Scan files received from external sources. Conduct regular awareness training on malware threats. Establish procedures for handling malware incidents. Consider advanced threat protection mechanisms (sandboxing, behaviour analysis, EDR).

**Typical implementation evidence:** Anti-malware deployment records, signature update logs, malware incident reports, scanning configuration records, threat detection metrics, EDR/XDR deployment records.

---

## A.8.8 Management of Technical Vulnerabilities

**Control:** Information about technical vulnerabilities of information systems in use shall be obtained, the organization's exposure to such vulnerabilities shall be evaluated and appropriate measures shall be taken.

**Implementation guidance:** Establish a vulnerability management process. Identify information sources for technical vulnerabilities (vendor advisories, CVE databases, threat intelligence). Conduct regular vulnerability assessments and penetration testing. Define timelines for patch application based on vulnerability severity. Test patches before deployment. Track and report on vulnerability remediation. Implement compensating controls when patches cannot be applied immediately.

**Typical implementation evidence:** Vulnerability management policy, vulnerability scan reports, patch management records, penetration test reports, remediation tracking records, vulnerability metrics dashboards.

---

## A.8.9 Configuration Management

**Control:** Configurations, including security configurations, of hardware, software, services and networks shall be established, documented, implemented, monitored and reviewed.

**Implementation guidance:** Define and document standard security configurations (hardening baselines) for all systems. Implement configuration management tools. Monitor for configuration drift from approved baselines. Review and update configurations when vulnerabilities are identified or systems change. Restrict the ability to change system configurations. Maintain an inventory of current configurations.

**Typical implementation evidence:** Configuration baselines, hardening standards (CIS benchmarks), configuration management tool records, configuration drift reports, change management records for configuration changes.

---

## A.8.10 Information Deletion

**Control:** Information stored in information systems, devices or in any other storage media shall be deleted when no longer required.

**Implementation guidance:** Implement data retention and deletion policies aligned with legal, regulatory, and business requirements. Automate deletion where possible. Verify that deletion is performed completely and irreversibly for sensitive data. Address data in all locations including backups, archives, and cloud storage. Document deletion activities and maintain deletion logs.

**Typical implementation evidence:** Data retention policy, deletion procedures, deletion logs, automated deletion configurations, verification records, data mapping showing storage locations.

---

## A.8.11 Data Masking

**Control:** Data masking shall be used in accordance with the organization's topic-specific policy on access control and other related topic-specific policies, and business requirements, taking applicable legislation into consideration.

**Implementation guidance:** This is a new control in the 2022 version. Implement data masking techniques (anonymization, pseudonymization, tokenization) for protecting sensitive data in non-production environments, testing, training, analytics, and reporting. Define which data requires masking based on classification. Ensure masking techniques are appropriate to the use case and cannot be reversed without authorization. Consider regulatory requirements (e.g., GDPR) when selecting masking techniques.

**Typical implementation evidence:** Data masking policy, masking implementation records, test environment data management procedures, masking technique documentation, compliance records for data protection regulations.

---

## A.8.12 Data Leakage Prevention

**Control:** Data leakage prevention measures shall be applied to systems, networks and any other devices that process, store or transmit sensitive information.

**Implementation guidance:** This is a new control in the 2022 version. Implement DLP tools and processes to detect and prevent unauthorized information disclosure. Monitor channels through which data can leak (email, web uploads, removable media, cloud storage, print). Define DLP policies based on data classification. Implement content inspection and contextual analysis. Establish procedures for responding to DLP alerts. Educate users about data leakage risks and responsibilities.

**Typical implementation evidence:** DLP policy, DLP tool deployment records, DLP rule configurations, DLP alert and incident records, channel monitoring configurations, user awareness training on data handling.

---

## A.8.13 Information Backup

**Control:** Backup copies of information, software and systems shall be maintained and regularly tested in accordance with the agreed topic-specific policy on backup.

**Implementation guidance:** Define a backup policy covering scope, frequency, retention, storage locations, and testing requirements. Implement automated backup processes. Store backups in a secure, separate location (off-site or cloud). Encrypt backups containing sensitive information. Test backup restoration regularly. Monitor backup success and failure. Include system configurations and application data in backup scope. Align backup requirements with business continuity objectives (RPO/RTO).

**Typical implementation evidence:** Backup policy, backup schedules, backup success/failure logs, restoration test records, off-site storage arrangements, backup encryption configurations, backup monitoring dashboards.

---

## A.8.14 Redundancy of Information Processing Facilities

**Control:** Information processing facilities shall be implemented with sufficient redundancy to meet availability requirements.

**Implementation guidance:** Identify availability requirements for information processing facilities based on business needs. Implement redundancy at appropriate levels (hardware, network, data centre, geographic). Test failover mechanisms regularly. Implement load balancing where appropriate. Consider active-active and active-passive configurations. Align redundancy with business continuity and disaster recovery requirements.

**Typical implementation evidence:** Availability requirements documentation, redundancy architecture diagrams, failover test records, load balancer configurations, high availability monitoring records, disaster recovery plans.

---

## A.8.15 Logging

**Control:** Logs that record activities, exceptions, faults and other relevant events shall be produced, stored, protected and analysed.

**Implementation guidance:** Define what events shall be logged (authentication attempts, access to critical resources, system administration activities, changes to security settings, failed operations, policy violations). Protect log files from tampering and unauthorized access. Ensure sufficient storage for log retention. Centralize log collection using SIEM or log management tools. Define log retention periods aligned with legal and business requirements. Include timestamps and sufficient detail for forensic analysis.

**Typical implementation evidence:** Logging policy, log management tool deployment, log retention configurations, log protection mechanisms, SIEM deployment records, log review procedures, sample log analysis reports.

---

## A.8.16 Monitoring Activities

**Control:** Networks, systems and applications shall be monitored for anomalous behaviour and appropriate actions taken to evaluate potential information security incidents.

**Implementation guidance:** This is a new control in the 2022 version. Implement continuous monitoring of networks, systems, and applications. Define baselines for normal behaviour. Detect and alert on anomalous activities. Correlate events across multiple sources. Implement automated analysis where possible. Establish procedures for investigating and responding to monitoring alerts. Consider using Security Operations Centre (SOC) capabilities, whether internal or managed.

**Typical implementation evidence:** Monitoring policy, monitoring tool deployment records, baseline configurations, alert rules and thresholds, monitoring dashboards, incident response procedures linked to monitoring, SOC operational procedures.

---

## A.8.17 Clock Synchronization

**Control:** The clocks of information processing systems used by the organization shall be synchronized to approved time sources.

**Implementation guidance:** Define an approved time source (e.g., NTP server synchronized to a recognized reference). Configure all systems to synchronize their clocks to the approved source. Monitor clock synchronization status. Document time zone settings and daylight saving time handling. Accurate timestamps are essential for log correlation and forensic analysis.

**Typical implementation evidence:** NTP configuration records, time synchronization monitoring, time source documentation, clock drift alerting.

---

## A.8.18 Use of Privileged Utility Programs

**Control:** The use of utility programs that can be capable of overriding system and application controls shall be restricted and tightly controlled.

**Implementation guidance:** Identify privileged utility programs (system utilities, database tools, network diagnostic tools). Restrict access to authorized personnel only. Log all usage of privileged utilities. Remove or disable unnecessary utility programs. Implement time-limited access to utility programs where appropriate. Separate utility program access from standard user access.

**Typical implementation evidence:** Privileged utility inventory, access restriction configurations, usage logs, authorization records, utility program removal/disabling records.

---

## A.8.19 Installation of Software on Operational Systems

**Control:** Procedures and measures shall be implemented to securely manage software installation on operational systems.

**Implementation guidance:** Restrict software installation to authorized personnel. Implement a formal change management process for software installation. Only install approved and licensed software. Test software before installation in production. Maintain records of all software installed. Implement application whitelisting where appropriate. Monitor for unauthorized software installations.

**Typical implementation evidence:** Software installation policy, change management records, approved software list, installation logs, application whitelisting configurations, software audit records.

---

## A.8.20 Networks Security

**Control:** Networks and network devices shall be managed and controlled to protect information in systems and applications.

**Implementation guidance:** Implement network security controls including firewalls, intrusion detection/prevention systems, network access control. Define and implement network security architecture. Control network access based on business and security requirements. Monitor network traffic for anomalous behaviour. Implement secure protocols for network communications. Document the network architecture and security controls. Regularly review and update network security configurations.

**Typical implementation evidence:** Network architecture diagrams, firewall rule sets, IDS/IPS deployment records, network access control configurations, network monitoring records, network security policy.

---

## A.8.21 Security of Network Services

**Control:** Security mechanisms, service levels and service requirements of network services shall be identified, implemented and monitored.

**Implementation guidance:** Identify security requirements for network services (in-house and outsourced). Include security requirements in network service agreements. Monitor service levels and security compliance. Implement redundancy for critical network services. Regularly assess the security of network service providers.

**Typical implementation evidence:** Network service agreements, SLA monitoring records, security assessment records for network providers, network service security requirements documentation.

---

## A.8.22 Segregation of Networks

**Control:** Groups of information services, users and information systems shall be segregated in the organization's networks.

**Implementation guidance:** Segment networks into separate security domains based on trust levels and business requirements. Implement VLANs, subnets, or physically separate networks. Control traffic between network segments using firewalls and access control lists. Separate public-facing systems from internal networks (DMZ). Separate development, test, and production networks. Implement zero-trust network principles where appropriate.

**Typical implementation evidence:** Network segmentation diagrams, VLAN configurations, firewall rules between segments, DMZ architecture, network segmentation testing records.

---

## A.8.23 Web Filtering

**Control:** Access to external websites shall be managed to reduce exposure to malicious content.

**Implementation guidance:** This is a new control in the 2022 version. Implement web filtering solutions to block access to known malicious websites. Block or restrict access to inappropriate website categories. Maintain and update URL filtering databases. Implement SSL/TLS inspection where appropriate and legally permissible. Log web access for monitoring and investigation purposes. Allow legitimate business access while managing risk.

**Typical implementation evidence:** Web filtering policy, web filter deployment records, category blocking configurations, web access logs, exception request procedures, SSL inspection configurations.

---

## A.8.24 Use of Cryptography

**Control:** Rules for the effective use of cryptography, including cryptographic key management, shall be defined and implemented.

**Implementation guidance:** Define a cryptographic policy covering what information requires encryption, approved algorithms and key lengths, key management procedures (generation, distribution, storage, rotation, revocation, destruction), certificate management, and regulatory compliance for cryptographic use. Use industry-recognized algorithms and sufficient key lengths. Implement secure key storage (HSMs where warranted). Plan for cryptographic agility (ability to update algorithms when weaknesses are discovered).

**Typical implementation evidence:** Cryptographic policy, key management procedures, certificate inventory, HSM deployment records, encryption deployment records, cryptographic algorithm standards documentation.

---

## A.8.25 Secure Development Life Cycle

**Control:** Rules for the secure development of software and systems shall be established and applied.

**Implementation guidance:** Integrate security throughout the software development life cycle (SDLC). Define secure development policies and standards. Implement security requirements gathering, threat modelling, secure design, secure coding practices, security testing, and secure deployment procedures. Train developers in secure development practices. Use security tools (SAST, DAST, SCA) in the development pipeline. Conduct security reviews at key milestones.

**Typical implementation evidence:** Secure SDLC policy, security requirements in project documentation, threat models, secure coding guidelines, security tool integration in CI/CD, developer security training records.

---

## A.8.26 Application Security Requirements

**Control:** Information security requirements shall be identified, specified and approved when developing or acquiring applications.

**Implementation guidance:** Define information security requirements for all application development and acquisition projects. Include authentication, access control, data protection, session management, input validation, output encoding, error handling, logging, and cryptography requirements. Base requirements on risk assessments and regulatory obligations. Verify requirements are met through testing before deployment.

**Typical implementation evidence:** Application security requirements documents, security acceptance criteria, requirements traceability matrices, security test plans linked to requirements.

---

## A.8.27 Secure System Architecture and Engineering Principles

**Control:** Principles for engineering secure systems shall be established, documented, maintained and applied to any information system development activities.

**Implementation guidance:** Document secure architecture and engineering principles including defence in depth, least privilege, fail-safe defaults, separation of duties, economy of mechanism, complete mediation, and zero trust. Apply principles consistently across all system development activities. Review and update principles based on emerging threats and best practices. Ensure architects and engineers are trained in secure design principles.

**Typical implementation evidence:** Secure architecture principles document, architecture review records, security design patterns, architecture review checklists, training records for architects.

---

## A.8.28 Secure Coding

**Control:** Secure coding principles shall be applied to software development.

**Implementation guidance:** This is a new control in the 2022 version. Establish secure coding standards (e.g., OWASP, CERT). Implement input validation, output encoding, parameterized queries, proper error handling, and secure session management. Use automated code analysis tools (SAST). Conduct code reviews with a security focus. Address common vulnerabilities (OWASP Top 10, CWE Top 25). Train developers in secure coding practices specific to their technology stack.

**Typical implementation evidence:** Secure coding standards, SAST tool deployment and scan results, code review records with security findings, developer training on secure coding, vulnerability remediation records from code analysis.

---

## A.8.29 Security Testing in Development and Acceptance

**Control:** Security testing processes shall be defined and implemented in the development life cycle.

**Implementation guidance:** Define security testing requirements for all stages of development. Implement static analysis (SAST), dynamic analysis (DAST), and software composition analysis (SCA). Conduct penetration testing before production deployment. Implement security acceptance criteria. Test security controls, access controls, input validation, and error handling. Address identified vulnerabilities before release. Maintain records of security testing activities and results.

**Typical implementation evidence:** Security testing plans, SAST/DAST/SCA scan results, penetration test reports, security acceptance test results, vulnerability tracking and remediation records.

---

## A.8.30 Outsourced Development

**Control:** The organization shall direct, monitor and review the activities related to outsourced system development.

**Implementation guidance:** Include security requirements in outsourced development contracts. Require adherence to the organization's secure development practices. Conduct security reviews of outsourced code. Retain the right to audit outsourced development activities. Monitor compliance with security requirements throughout the development process. Implement secure code handover procedures.

**Typical implementation evidence:** Outsourced development contracts with security clauses, security review records, audit reports, code quality and security assessments, vendor compliance monitoring records.

---

## A.8.31 Separation of Development, Test and Production Environments

**Control:** Development, testing and production environments shall be separated and secured.

**Implementation guidance:** Implement separate environments for development, testing, and production. Control the movement of code between environments through formal change management. Restrict developer access to production environments. Ensure test data does not contain production sensitive data (see A.8.33). Apply appropriate security controls to each environment. Document environment configurations and separation controls.

**Typical implementation evidence:** Environment architecture diagrams, access control configurations per environment, change management records for code promotion, environment separation verification records.

---

## A.8.32 Change Management

**Control:** Changes to information processing facilities and information systems shall be subject to change management procedures.

**Implementation guidance:** Implement formal change management procedures covering change request, impact assessment, authorization, testing, implementation, and review. Classify changes by risk and impact level. Implement emergency change procedures with retrospective authorization. Maintain a change log. Ensure rollback plans are in place. Review changes for security impact.

**Typical implementation evidence:** Change management policy, change request records, change advisory board minutes, change implementation records, rollback plans, post-implementation reviews.

---

## A.8.33 Test Information

**Control:** Test information shall be appropriately selected, protected and managed.

**Implementation guidance:** Avoid using production data containing personal or sensitive information for testing. Where production data is necessary, implement data masking or anonymization. Control access to test data. Remove test data after testing is complete. Maintain records of test data usage. Ensure test data does not compromise the confidentiality of production information.

**Typical implementation evidence:** Test data management policy, data masking records for test environments, test data access controls, test data cleanup procedures, records of test data provisioning.

---

## A.8.34 Protection of Information Systems During Audit Testing

**Control:** Audit tests and other assurance activities involving assessment of operational systems shall be planned and agreed between the tester and appropriate management.

**Implementation guidance:** Plan audit testing to minimize disruption to business operations. Agree on the scope, timing, and methodology of audit tests. Restrict access to audit tools and data. Protect audit test results from unauthorized disclosure. Remove audit tools and data after testing is complete. Ensure audit activities do not compromise system security or availability.

**Typical implementation evidence:** Audit test plans, management approval records, audit tool access controls, audit schedule documentation, post-audit cleanup records.
