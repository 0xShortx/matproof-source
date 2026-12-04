---
title: "DORA Implementation Guide - Practical Checklist"
source: "Implementation Guidance"
articles: "Cross-reference"
framework: "dora"
category: "practical"
---

# DORA Implementation Guide

## Implementation Checklist by DORA Pillar

### Pillar 1: ICT Risk Management (Articles 5-16)

#### Governance & Organisation (Art. 5)
- [ ] Management body has formally approved the ICT risk management framework
- [ ] Clear roles and responsibilities defined for all ICT-related functions
- [ ] ICT risk management roles documented and communicated
- [ ] Management body members complete annual ICT risk training
- [ ] Budget allocated for digital operational resilience
- [ ] Reporting channels established from ICT to management body

#### ICT Risk Management Framework (Art. 6)
- [ ] Comprehensive, documented ICT risk management framework exists
- [ ] Framework covers strategies, policies, procedures, protocols and tools
- [ ] Digital operational resilience strategy documented and annually reviewed
- [ ] Risk tolerance levels for ICT risk explicitly defined
- [ ] Key performance indicators and key risk metrics established
- [ ] Legacy ICT systems assessed annually

#### ICT Systems & Tools (Art. 7)
- [ ] ICT systems appropriate for operations scale
- [ ] Systems reliable and equipped with sufficient capacity
- [ ] Peak load handling capability verified
- [ ] Systems technologically resilient for adverse conditions

#### Identification (Art. 8)
- [ ] All ICT-supported business functions identified and classified
- [ ] All information assets and ICT assets documented
- [ ] Asset inventory maintained with criticality classification
- [ ] Dependencies mapped between assets and functions
- [ ] ICT third-party dependencies identified
- [ ] Annual review of classification completed

#### Protection & Prevention (Art. 9)
- [ ] Information security policy documented
- [ ] Network and infrastructure management using appropriate techniques
- [ ] Access control policies implemented (physical and logical)
- [ ] Strong authentication mechanisms in place
- [ ] ICT change management procedures documented and followed
- [ ] Encryption policies for data at rest and in transit

#### Detection (Art. 10)
- [ ] Anomalous activity detection mechanisms deployed
- [ ] Multiple layers of control with defined alert thresholds
- [ ] Automatic alert mechanisms for incident response staff
- [ ] User activity monitoring in place
- [ ] ICT anomaly detection operational

#### Response & Recovery (Art. 11)
- [ ] ICT business continuity policy documented
- [ ] ICT response and recovery plans established
- [ ] Crisis management function designated (non-microenterprises)
- [ ] Plans tested at least annually
- [ ] Records maintained of activities during disruptions
- [ ] Recovery time and recovery point objectives defined per function

#### Backup (Art. 12)
- [ ] Backup policies specifying scope and frequency
- [ ] Restoration and recovery procedures documented
- [ ] Backup systems physically and logically segregated
- [ ] Redundant ICT capacities maintained
- [ ] Recovery time/point objectives verifiable

#### Learning & Evolving (Art. 13)
- [ ] Vulnerability and threat intelligence capabilities established
- [ ] Post-incident review process for major incidents
- [ ] ICT security awareness programme for all staff
- [ ] Digital operational resilience training programme
- [ ] Effectiveness monitoring of resilience strategy

#### Communication (Art. 14)
- [ ] Responsible disclosure plan for incidents
- [ ] Internal staff communication policies
- [ ] External stakeholder communication policies
- [ ] Designated person for public/media communication on ICT incidents

### Pillar 2: ICT Incident Management & Reporting (Articles 17-23)

#### Incident Management Process (Art. 17)
- [ ] ICT incident management process defined and documented
- [ ] All ICT incidents recorded (not just major)
- [ ] Early warning indicators established
- [ ] Incident classification procedures in place (per Art. 18 criteria)
- [ ] Roles and responsibilities for incident types defined
- [ ] Communication and escalation plans established
- [ ] Senior management notification procedures for major incidents
- [ ] Incident response procedures to mitigate impact

#### Incident Classification (Art. 18)
- [ ] Classification criteria aligned with RTS thresholds
- [ ] Client impact assessment methodology
- [ ] Duration tracking mechanisms
- [ ] Geographic spread assessment capability
- [ ] Data loss impact evaluation
- [ ] Service criticality mapping
- [ ] Economic impact estimation methodology

#### Incident Reporting (Art. 19)
- [ ] Initial notification capability within 4 hours of classification as major (and no later than 24 hours after detection)
- [ ] Intermediate report template and process (72-hour deadline)
- [ ] Final report template and process (1-month deadline)
- [ ] Reporting channel to competent authority established
- [ ] Voluntary significant cyber threat notification process
- [ ] Report content aligned with RTS requirements

### Pillar 3: Digital Operational Resilience Testing (Articles 24-27)

#### Testing Programme (Art. 24)
- [ ] Digital operational resilience testing programme established
- [ ] Risk-based approach to testing scope and frequency
- [ ] Independent testers engaged (internal or external)
- [ ] Annual testing of critical/important function ICT systems
- [ ] Remediation process for identified issues
- [ ] Internal validation methodology for issue resolution

#### ICT Testing Types (Art. 25)
- [ ] Vulnerability assessments and scans
- [ ] Network security assessments
- [ ] Gap analyses
- [ ] Physical security reviews
- [ ] Source code reviews (where feasible)
- [ ] Scenario-based testing
- [ ] Performance testing
- [ ] End-to-end testing
- [ ] Penetration testing
- [ ] Open source analyses

#### TLPT - Threat-Led Penetration Testing (Art. 26)
- [ ] Determine if entity is designated for TLPT
- [ ] If designated: TLPT scope covers critical/important functions
- [ ] Testing on live production systems
- [ ] ICT third-party providers included in scope
- [ ] External testers meeting Art. 27 requirements engaged
- [ ] TLPT conducted at least every 3 years
- [ ] Results reported to competent authority
- [ ] Remediation plans implemented

### Pillar 4: ICT Third-Party Risk Management (Articles 28-44)

#### Third-Party Strategy (Art. 28)
- [ ] ICT third-party risk strategy adopted and regularly reviewed
- [ ] Policy on use of ICT services for critical/important functions
- [ ] Register of information maintained for all ICT contracts
- [ ] Annual reporting to competent authority on ICT arrangements
- [ ] Timely notification of new critical ICT service arrangements

#### Concentration Risk (Art. 29)
- [ ] ICT concentration risk assessed before new contracts
- [ ] Substitutability of providers evaluated
- [ ] Alternative solutions considered (cost-benefit)
- [ ] Multi-vendor strategy considered

#### Contractual Requirements (Art. 30)
- [ ] All ICT contracts in writing with clear SLAs
- [ ] Required contractual provisions present:
  - Service description and sub-contracting conditions
  - Data location and processing requirements
  - Data protection provisions (GDPR alignment)
  - Data access and portability on termination
  - Service level descriptions
  - Incident assistance obligations
  - Cooperation with competent authorities
  - Termination rights and notice periods
  - Staff awareness training participation
- [ ] Additional provisions for critical/important functions:
  - Quantitative/qualitative performance targets
  - Business contingency and security requirements
  - TLPT participation obligations
  - Ongoing monitoring and audit rights
  - Exit strategies with transition periods

## Control Mapping: DORA to Common Frameworks

### DORA ↔ ISO 27001:2022

| DORA Article | ISO 27001 Control | Area |
|-------------|-------------------|------|
| Art. 5 (Governance) | A.5.1, A.5.2 | Policies, Roles |
| Art. 6 (Risk Framework) | A.5.3, 6.1 | Risk Assessment |
| Art. 7 (ICT Systems) | A.8.1, A.8.9 | Asset Management |
| Art. 8 (Identification) | A.5.9, A.8.1 | Inventory, Classification |
| Art. 9 (Protection) | A.5.10-5.17, A.8.2-8.5 | Access Control, Crypto |
| Art. 10 (Detection) | A.8.15, A.8.16 | Monitoring, Logging |
| Art. 11 (Response) | A.5.24-5.28 | Incident Management |
| Art. 12 (Backup) | A.8.13, A.8.14 | Backup, Redundancy |
| Art. 13 (Learning) | A.5.27, 10.2 | Post-Incident, Training |
| Art. 14 (Communication) | A.5.5, A.5.6 | Communication Plans |
| Art. 17-23 (Incidents) | A.5.24-5.28, A.6.8 | Incident Lifecycle |
| Art. 24-27 (Testing) | A.8.8, A.8.34 | Vulnerability Mgmt, Audit |
| Art. 28-44 (Third-Party) | A.5.19-5.23 | Supplier Management |

### DORA ↔ SOC 2

| DORA Article | SOC 2 Criteria | Area |
|-------------|---------------|------|
| Art. 5-6 | CC1.1-CC1.5 | Control Environment |
| Art. 6-8 | CC3.1-CC3.4 | Risk Assessment |
| Art. 9 | CC5.1-CC5.3, CC6.1-CC6.8 | Control Activities, Access |
| Art. 10 | CC7.1-CC7.4 | Monitoring |
| Art. 11-12 | A1.1-A1.3 | Availability |
| Art. 17-23 | CC7.3-CC7.5 | Incident Management |
| Art. 28-44 | CC9.1-CC9.2 | Vendor Management |

## Implementation Timeline

### Phase 1: Assessment (Months 1-2)
1. Current state assessment against DORA requirements
2. Gap identification and prioritisation
3. Resource and budget planning
4. Project governance establishment

### Phase 2: Framework Design (Months 3-4)
1. ICT risk management framework documentation
2. Digital operational resilience strategy
3. Policy updates and creation
4. Incident management process design
5. Third-party management procedures

### Phase 3: Implementation (Months 5-8)
1. Deploy ICT risk management tools
2. Implement monitoring and detection capabilities
3. Establish incident reporting workflows
4. Set up third-party register of information
5. Develop testing programme
6. Staff training and awareness

### Phase 4: Testing & Validation (Months 9-10)
1. Execute digital operational resilience testing
2. Test incident management and reporting processes
3. Validate business continuity plans
4. Conduct internal audit of DORA controls

### Phase 5: Continuous Improvement (Ongoing)
1. Annual framework review and update
2. Continuous monitoring and detection
3. Regular testing programme execution
4. Ongoing staff training
5. Third-party risk monitoring
6. Incident post-mortems and lessons learned

## Common Implementation Challenges

1. **Legacy ICT systems:** Many financial entities have systems that are difficult to assess and secure. Plan dedicated effort for legacy system inventorying and risk assessment.

2. **Third-party contractual renegotiation:** Existing contracts may not meet DORA Art. 30 requirements. Start renegotiation early, particularly for critical ICT providers.

3. **Incident classification calibration:** The RTS thresholds may require adjustment of existing incident triage processes. Test with historical incidents.

4. **TLPT scope and coordination:** TLPT is resource-intensive. Engage with the competent authority early on scope validation.

5. **Group-level consolidation:** Applying DORA at sub-consolidated and consolidated levels requires coordination across entities and jurisdictions.

6. **ICT concentration risk data:** Comprehensive data on ICT dependencies may not exist. Build the register of information incrementally.

7. **Management body engagement:** Ensuring board members complete ICT training and actively oversee ICT risk requires cultural change.

8. **Proportionality documentation:** Entities must document how they apply proportionality - this is an area BaFin reviews closely.
