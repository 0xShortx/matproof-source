---
title: "SOC 2 Availability Criteria (A1)"
source: "AICPA TSP Section 100"
articles: "A1.1, A1.2, A1.3"
framework: "soc2"
category: "standard"
---

# SOC 2 Availability Criteria (A1)

## Overview

The Availability category of the Trust Service Criteria addresses whether the system is available for operation and use as committed or agreed upon. Availability refers to the accessibility of information used by the entity's systems, as well as the products or services provided to its customers.

Availability does not mean 100% uptime. It means the entity meets its commitments regarding system accessibility. These commitments are typically documented in service level agreements (SLAs), contracts, or system descriptions. The entity must demonstrate that it has controls in place to support the availability commitments it has made.

The Availability criteria consist of three points (A1.1, A1.2, A1.3). These criteria build on the Common Criteria (CC), particularly CC7 (System Operations) and CC9 (Risk Mitigation). Organizations including Availability in their SOC 2 scope must address both the Common Criteria and the supplemental Availability criteria.

## Relationship to Common Criteria

The Availability criteria do not exist in isolation. They are supplemental to the Common Criteria and rely on several CC groups for their foundation:

| CC Criteria | Relationship to Availability |
|-------------|------------------------------|
| CC6.1 | Security infrastructure protects system availability |
| CC7.1 | Vulnerability detection prevents availability-impacting events |
| CC7.2 | Monitoring detects availability anomalies |
| CC7.3-CC7.4 | Incident response addresses availability incidents |
| CC7.5 | Recovery from incidents restores availability |
| CC8.1 | Change management prevents availability-impacting changes |
| CC9.1 | Vendor management ensures third-party availability |

Many controls that satisfy CC criteria also contribute to meeting Availability criteria. Organizations should map their controls to both CC and A1 criteria to demonstrate comprehensive coverage.

---

## A1.1 - System Availability Maintenance

**Criteria**: The entity maintains, monitors, and evaluates current processing capacity and use of system components (infrastructure, data, and software) to manage capacity demand and to enable the implementation of additional capacity to help meet its availability commitments and system requirements.

### What This Means

The organization must proactively manage its infrastructure, software, and data to ensure system availability. This includes capacity planning, performance monitoring, maintenance procedures, and the ability to scale resources to meet demand. The entity must demonstrate that it understands its current capacity, monitors usage trends, and can respond to capacity demands before they impact availability.

### Key Control Areas

**Capacity Management**:
- Monitoring of CPU, memory, disk, network utilization across all critical systems
- Capacity planning processes that project future needs based on historical trends and business growth
- Auto-scaling configurations for cloud-based infrastructure
- Capacity thresholds and alerts that trigger scaling actions before service degradation
- Regular capacity reviews (at least quarterly) with documented analysis

**Performance Monitoring**:
- Real-time monitoring of system performance metrics
- Application performance monitoring (APM) tools deployed on critical services
- Synthetic monitoring and health checks for customer-facing services
- Uptime monitoring with alerting for availability targets
- Response time and latency monitoring against defined thresholds

**Infrastructure Maintenance**:
- Scheduled maintenance windows communicated to stakeholders
- Patch management processes for operating systems, middleware, and applications
- Hardware lifecycle management and replacement schedules
- Redundancy configurations (load balancers, database replication, failover clusters)
- Network redundancy and multi-path connectivity

**Software Maintenance**:
- Application update and deployment procedures that minimize downtime
- Database maintenance procedures (indexing, optimization, purging)
- Third-party software and dependency management
- End-of-life software tracking and migration planning

### Evidence Auditors Look For

- Capacity monitoring dashboards and reports showing current utilization
- Capacity planning documents with projections and scaling plans
- Auto-scaling configuration evidence (cloud provider settings, policies)
- Uptime monitoring tool configurations and historical reports (e.g., Datadog, PagerDuty, Pingdom)
- SLA/uptime reports showing performance against commitments
- Maintenance window schedules and communication records
- Patch management records showing timely application of patches
- Infrastructure architecture diagrams showing redundancy
- Performance trend reports over the review period
- Incident records related to capacity issues and resolution
- Evidence of load testing or stress testing for critical systems

---

## A1.2 - Environmental Threat Recovery

**Criteria**: The entity authorizes, designs, develops or acquires, implements, operates, approves, maintains, and monitors environmental protections, software, data backup, and recovery infrastructure to meet its availability commitments and system requirements.

### What This Means

The organization must implement controls to protect against and recover from environmental threats, including natural disasters, power failures, hardware failures, network disruptions, and other events that could impact system availability. This criterion addresses both prevention (environmental protections) and recovery (backup and recovery infrastructure).

### Key Control Areas

**Environmental Protections**:
- Data center environmental controls (HVAC, temperature and humidity monitoring)
- Fire detection and suppression systems
- Water/flood detection sensors
- Uninterruptible power supply (UPS) systems
- Backup power generators with automatic failover
- Physical security controls preventing unauthorized environmental interference
- Geographic distribution of critical infrastructure to mitigate regional events

**Data Backup**:
- Backup policies defining frequency, retention, and scope
- Automated backup schedules for all critical systems and data
- Backup encryption (at rest and in transit to backup storage)
- Off-site or geographically separated backup storage
- Backup monitoring with alerting for failures
- Backup integrity verification procedures
- Immutable backup capabilities to protect against ransomware

**Recovery Infrastructure**:
- Defined Recovery Time Objectives (RTO) for each critical system
- Defined Recovery Point Objectives (RPO) for each critical data store
- Failover infrastructure (hot, warm, or cold standby environments)
- Database replication and failover configurations
- Network failover and redundant connectivity
- Cloud-based disaster recovery infrastructure
- Documented recovery procedures and runbooks

**Incident and Event Response**:
- Environmental monitoring and alerting systems
- Escalation procedures for environmental events
- Communication procedures for availability-impacting events
- Vendor notification and coordination procedures
- Customer notification procedures for planned and unplanned downtime

### Evidence Auditors Look For

- Data center environmental monitoring logs and reports
- Environmental control maintenance records
- UPS and generator testing records (at least semi-annual)
- Backup configuration documentation and schedules
- Backup job logs showing successful completion
- Backup restoration test records (at least quarterly, preferably monthly)
- RTO and RPO definitions for critical systems
- Failover configuration documentation
- Failover test results and records
- Geographic distribution evidence for backup and recovery infrastructure
- Cloud provider SLA documentation (if using cloud services)
- Incident records for environmental events and response actions
- Customer notification records for downtime events
- Status page or communication platform configuration

---

## A1.3 - Business Continuity and Disaster Recovery Testing

**Criteria**: The entity tests recovery plan procedures supporting system recovery to meet its availability commitments and system requirements.

### What This Means

The organization must regularly test its business continuity and disaster recovery plans to validate that recovery procedures work as intended and that RTO and RPO targets can be met. Testing must be documented, results must be analyzed, and identified deficiencies must be remediated.

### Key Control Areas

**Business Continuity Plan (BCP)**:
- Documented BCP covering all critical business processes
- Business impact analysis (BIA) identifying critical systems and processes
- Recovery priority ordering for systems and services
- Communication plans for continuity events (internal and external)
- Alternate processing arrangements (work-from-home, alternate sites)
- BCP ownership and management responsibility assignment
- Annual BCP review and update

**Disaster Recovery Plan (DRP)**:
- Documented DRP for each critical system and application
- Step-by-step recovery procedures and runbooks
- Recovery team roles and contact information
- Recovery environment specifications and configurations
- Data restoration procedures from backups
- Network recovery and reconfiguration procedures
- Application and service restart procedures and dependency ordering

**Testing Program**:
- Defined testing schedule (at least annual, preferably more frequent)
- Multiple test types employed:
  - **Tabletop exercises**: Discussion-based walkthrough of recovery scenarios
  - **Functional tests**: Actual recovery of specific systems or components
  - **Full-scale tests**: Complete failover to disaster recovery environment
  - **Communication tests**: Validation of notification and escalation procedures
- Test scenarios covering relevant threat types (infrastructure failure, data center loss, ransomware, cloud provider outage)
- Test results documentation including:
  - Test objectives and scope
  - Test execution steps and timeline
  - Actual RTO/RPO achieved vs. targets
  - Issues identified during testing
  - Lessons learned
- Remediation tracking for issues identified during testing
- Evidence of plan updates based on test results

**Continuous Improvement**:
- Post-test review meetings and documented outcomes
- Plan updates based on infrastructure changes, organizational changes, or test results
- Incorporation of lessons learned from actual incidents
- Regular BIA updates to reflect changes in system criticality

### Evidence Auditors Look For

- BCP and DRP documents (current versions with review dates)
- Business impact analysis documentation
- RTO/RPO targets for each critical system
- DR test schedule and calendar
- DR test plans with defined objectives and scenarios
- DR test execution records and results
- Evidence of actual RTO/RPO achieved during tests
- DR test issue/deficiency log and remediation tracking
- Tabletop exercise agendas, attendance, and notes
- Post-test review meeting minutes
- BCP/DRP update records showing revisions based on test findings
- Management review and approval of test results
- Evidence of plan distribution to recovery team members
- Contact list updates and verification records

---

## Common Implementation Patterns

### Cloud-Native Organizations

For organizations operating primarily in the cloud, Availability controls often include:
- Multi-AZ (Availability Zone) deployments
- Auto-scaling groups with defined scaling policies
- Managed database services with automated backups and replication
- Infrastructure-as-Code (IaC) enabling rapid environment recreation
- Container orchestration (Kubernetes) with self-healing capabilities
- CDN deployment for global availability
- Cloud provider SLA documentation and monitoring

### SaaS Organizations

SaaS companies commonly implement:
- Public status pages (e.g., Statuspage.io) for customer communication
- Defined SLAs with uptime percentage commitments (99.9%, 99.95%, 99.99%)
- Automated monitoring and alerting with on-call rotation
- Blue/green or canary deployments for zero-downtime updates
- Database read replicas and connection pooling
- Rate limiting and DDoS protection

### Hybrid Infrastructure

Organizations with both on-premises and cloud infrastructure address:
- VPN or dedicated connectivity between environments
- Consistent backup and recovery procedures across both environments
- Cross-environment failover capabilities
- Unified monitoring across on-premises and cloud systems

---

## Relationship Between A1 Criteria

The three Availability criteria form a progression:

1. **A1.1** (Maintenance): Proactive management to prevent availability issues
2. **A1.2** (Recovery Infrastructure): Controls and infrastructure to recover when issues occur
3. **A1.3** (Testing): Validation that recovery controls actually work

Together, they ensure an organization can maintain availability under normal operations, recover from disruptions, and prove that recovery capabilities function as intended.

---

## Key Metrics for Availability

Organizations commonly track and report on:

| Metric | Description | Typical Target |
|--------|-------------|----------------|
| Uptime percentage | Time system is available vs. total time | 99.9% - 99.99% |
| Mean Time to Detect (MTTD) | Time to identify an availability incident | < 5 minutes |
| Mean Time to Respond (MTTR) | Time to begin incident response | < 15 minutes |
| Mean Time to Recover | Time to restore normal operations | < 4 hours (varies by system) |
| RTO achieved | Actual recovery time vs. target | Within defined RTO |
| RPO achieved | Actual data loss vs. target | Within defined RPO |
| Planned downtime | Scheduled maintenance windows | < 4 hours/month |
| Backup success rate | Successful backups vs. total attempts | > 99% |
| DR test pass rate | Successful DR tests vs. total tests | 100% |
