---
title: "SOC 2 Processing Integrity Criteria (PI1)"
source: "AICPA TSP Section 100"
articles: "PI1.1, PI1.2, PI1.3, PI1.4, PI1.5"
framework: "soc2"
category: "standard"
---

# SOC 2 Processing Integrity Criteria (PI1)

## Overview

The Processing Integrity category of the Trust Service Criteria addresses whether system processing is complete, valid, accurate, timely, and authorized to meet the entity's objectives. Processing Integrity pertains to the correctness and reliability of the data processing performed by the system, not to the integrity of the data itself before it enters the system.

Processing Integrity is concerned with whether the system performs its intended function in an unimpaired manner, free from unauthorized or inadvertent manipulation. If a customer submits data to the system, Processing Integrity ensures that the system processes that data completely and accurately, produces correct outputs, and stores the results properly.

Important distinction: Processing Integrity does not guarantee that the data submitted by users is accurate. It guarantees that whatever data is submitted, the system processes it correctly according to its documented specifications.

The Processing Integrity criteria consist of five points (PI1.1 through PI1.5). These criteria are supplemental to the Common Criteria and are commonly included by organizations that process transactions, perform calculations, aggregate data, or transform data on behalf of their customers.

## Relationship to Common Criteria

| CC Criteria | Relationship to Processing Integrity |
|-------------|--------------------------------------|
| CC5.2 | Technology general controls support processing reliability |
| CC6.1-CC6.3 | Access controls prevent unauthorized modification of processing |
| CC7.1-CC7.2 | Monitoring detects processing anomalies and errors |
| CC7.3-CC7.4 | Incident response addresses processing integrity failures |
| CC8.1 | Change management ensures changes don't corrupt processing logic |

---

## PI1.1 - Processing Specifications and Definitions

**Criteria**: The entity obtains or generates, uses, and communicates quality information regarding the objectives related to processing, including definitions of data processed and product or service specifications, to support the use of products and services.

### What This Means

The organization must clearly define and document what the system is supposed to do: what inputs it accepts, how it processes those inputs, what outputs it produces, and what the expected behavior is under normal and error conditions. These specifications must be communicated to relevant stakeholders so that processing correctness can be verified.

### Key Control Areas

**Processing Specifications Documentation**:
- System design documents describing processing logic
- Functional specifications for each major processing function
- Data flow diagrams showing input-to-output transformations
- Business rules and calculation logic documentation
- Interface specifications for system-to-system data exchanges
- API documentation describing expected inputs, processing, and outputs
- Data schemas and data dictionaries
- Error handling specifications and expected error behavior
- Processing timeout and retry logic documentation

**Service Level Definitions**:
- Processing timeliness requirements (batch windows, real-time expectations)
- Accuracy requirements and acceptable error thresholds
- Completeness requirements (all records must be processed)
- Data format and validation requirements
- Output delivery schedules and methods

**Communication of Specifications**:
- Customer-facing documentation describing system processing behavior
- Internal documentation available to development, operations, and support teams
- Change notifications when processing specifications change
- Training materials for staff operating or supporting the system
- Release notes documenting processing changes

### Evidence Auditors Look For

- System design documentation and functional specifications
- Data flow diagrams for critical processing functions
- Business rules documentation
- API documentation with input/output specifications
- Data dictionaries or schema documentation
- Processing SLA documentation
- Customer-facing service descriptions
- Release notes or change logs documenting processing changes
- Training materials for operations staff
- Evidence of specification reviews and updates

---

## PI1.2 - System Input Completeness, Accuracy, and Timeliness

**Criteria**: The entity implements policies and procedures over system inputs, including controls over completeness, accuracy, and timeliness, to result in products, services, and reporting to meet the entity's objectives.

### What This Means

The organization must implement controls that ensure data entering the system is validated for completeness, accuracy, and timeliness before processing begins. While the organization cannot guarantee the accuracy of user-submitted data, it must validate that inputs conform to expected formats, ranges, and business rules.

### Key Control Areas

**Input Validation Controls**:
- Data type validation (numeric fields accept only numbers, dates are valid dates)
- Range validation (values within acceptable minimums and maximums)
- Format validation (email addresses, phone numbers, postal codes, currency formats)
- Referential integrity checks (foreign keys reference valid records)
- Mandatory field enforcement (required fields cannot be empty)
- Duplicate detection and prevention
- Business rule validation (logical checks before acceptance)
- Cross-field validation (related fields are consistent with each other)

**Completeness Controls**:
- Batch control totals (record counts, hash totals, financial totals)
- Sequence number validation for sequential data
- Missing record detection in batch processing
- Reconciliation of input counts to expected counts
- End-of-file markers and trailer records for batch files
- Acknowledgment mechanisms for received transmissions

**Timeliness Controls**:
- Input deadline monitoring and enforcement
- Timestamp validation (data is not stale or future-dated beyond acceptable range)
- Processing window monitoring (inputs received within expected windows)
- Late submission handling procedures
- Queue monitoring for real-time inputs to detect backlogs

**Error Handling for Invalid Inputs**:
- Rejection of invalid inputs with clear error messages
- Error logging with sufficient detail for investigation
- Error queues for inputs requiring manual review
- Notification to data submitters of rejected inputs
- Retry mechanisms for transient input failures
- Escalation procedures for systematic input errors

### Evidence Auditors Look For

- Input validation rules documentation and configuration
- Evidence of validation testing during development (unit tests, integration tests)
- Error logs showing input rejections and handling
- Batch control total reconciliation records
- Input error reports and resolution tracking
- Monitoring dashboards for input processing metrics
- Examples of validation rules in application code or configuration
- Sequence number or duplicate detection evidence
- Queue monitoring alerts and thresholds
- Customer communications regarding input requirements

---

## PI1.3 - System Processing Completeness, Accuracy, and Timeliness

**Criteria**: The entity implements policies and procedures over system processing to result in products, services, and reporting that are complete, accurate, and timely to meet the entity's objectives.

### What This Means

The organization must implement controls that ensure the system processes all accepted inputs completely, performs calculations and transformations accurately, and completes processing within required timeframes. This is the core of Processing Integrity: the system does what it is supposed to do.

### Key Control Areas

**Processing Accuracy Controls**:
- Automated testing of calculation logic (unit tests, integration tests)
- Reconciliation of processing outputs to expected results
- Checksum or hash verification for data transformations
- Parallel processing or dual calculation verification for critical functions
- Business rule enforcement during processing
- Mathematical accuracy controls (rounding rules, precision handling)
- Currency conversion accuracy controls
- Date/time handling and timezone processing rules

**Processing Completeness Controls**:
- Job scheduling and monitoring for batch processes
- Processing completion verification (all records processed)
- Record count reconciliation (input records = processed records + rejected records)
- Financial total reconciliation before and after processing
- Transaction completeness checks (all steps in a multi-step process completed)
- Orphan record detection (records that failed mid-processing)
- Dead letter queue monitoring for failed processing attempts

**Processing Timeliness Controls**:
- Batch job scheduling with defined processing windows
- Job execution monitoring and alerting for delays
- SLA tracking for processing completion times
- Real-time processing latency monitoring
- Timeout handling for long-running processes
- Priority queuing for time-sensitive processing
- Escalation procedures when processing SLAs are at risk

**Error Handling During Processing**:
- Transaction rollback capabilities for failed processing
- Error logging with full context (input data, processing step, error details)
- Retry logic with configurable retry counts and backoff
- Circuit breaker patterns for dependent service failures
- Manual intervention procedures for unrecoverable processing errors
- Alerting for processing failures and anomalies

### Evidence Auditors Look For

- Automated test suites and test execution results (unit, integration, end-to-end)
- Processing reconciliation reports (record counts, financial totals)
- Batch job monitoring dashboards and historical records
- Processing error logs and resolution records
- SLA compliance reports for processing timeliness
- Evidence of reconciliation procedures performed regularly
- Job scheduling configurations and monitoring alerts
- Transaction integrity evidence (ACID compliance, rollback capabilities)
- Processing exception reports and handling records
- Evidence of parallel testing or dual calculation verification for critical functions
- Code review records for processing logic changes

---

## PI1.4 - System Output Completeness, Accuracy, and Timeliness

**Criteria**: The entity implements policies and procedures to make available or deliver output completely, accurately, and timely in accordance with specifications to meet the entity's objectives.

### What This Means

The organization must ensure that the results of system processing are delivered to the correct recipients in the correct format, with complete and accurate content, and within required timeframes. This covers reports, data exports, API responses, notifications, and any other outputs produced by the system.

### Key Control Areas

**Output Completeness Controls**:
- Output record count verification against processing records
- Report completeness checks (all expected sections, data fields populated)
- Output file integrity verification (checksums, hash values)
- Confirmation of output delivery to all intended recipients
- Missing output detection and alerting
- Output inventory tracking (all expected outputs generated)

**Output Accuracy Controls**:
- Output format validation against specifications
- Sample verification of output data against source data
- Cross-referencing outputs with independent data sources
- Report accuracy review procedures
- Output data type and precision verification
- Automated comparison of output against expected results

**Output Timeliness Controls**:
- Output delivery schedule adherence monitoring
- SLA tracking for report and data delivery
- Automated distribution scheduling
- Alerting for delayed output delivery
- Customer notification for delayed outputs

**Output Distribution Controls**:
- Authorized recipient lists for each output type
- Secure delivery mechanisms (encrypted transmission, secure portals)
- Output access controls (role-based access to reports and data)
- Logging of output access and distribution
- Restrictions on output forwarding or redistribution
- Output retention and archival procedures

**Output Error Handling**:
- Output validation before distribution
- Error notification to operations when outputs fail validation
- Reprocessing and redistribution procedures for corrected outputs
- Customer notification for erroneous outputs that were distributed
- Correction tracking and audit trail

### Evidence Auditors Look For

- Output specifications and format documentation
- Output delivery schedules and SLA definitions
- Output completeness and accuracy check procedures
- Evidence of output validation before distribution
- Output distribution logs and delivery confirmations
- SLA compliance reports for output delivery
- Output error reports and correction records
- Customer notification records for output issues
- Authorized recipient lists and access controls
- Secure delivery method configurations
- Output reconciliation reports (output totals match processing totals)

---

## PI1.5 - Storage of Inputs and Outputs

**Criteria**: The entity implements policies and procedures to store inputs, items in processing, and outputs completely, accurately, and timely to meet the entity's objectives.

### What This Means

The organization must ensure that all inputs, intermediate processing data, and outputs are stored in a manner that preserves their completeness, accuracy, and availability for the required retention period. Data must not be corrupted, truncated, or lost during storage.

### Key Control Areas

**Data Storage Integrity**:
- Database integrity controls (referential integrity, constraints, triggers)
- File system integrity monitoring
- Storage redundancy (RAID, replication, distributed storage)
- Data corruption detection (checksums, hash verification)
- Write verification procedures
- Storage capacity monitoring and alerting
- Data type preservation during storage (no precision loss, no truncation)

**Storage Completeness**:
- Verification that all records are persisted (no data loss between processing and storage)
- Transaction logging to confirm successful writes
- Write-ahead logging or journaling for crash recovery
- Replication monitoring for distributed storage systems
- Storage audit trails showing data creation and modification

**Storage Retention**:
- Retention policies for inputs, processing data, and outputs
- Automated archival processes for aged data
- Retention compliance monitoring
- Legal hold capabilities for data subject to litigation
- Retention period metadata attached to stored data

**Storage Accessibility**:
- Archived data retrieval procedures and timeliness
- Data format preservation for long-term storage (avoiding format obsolescence)
- Index maintenance for efficient data retrieval
- Backup of stored data per backup policies

**Audit Trail**:
- Logging of all data creation, modification, and deletion events
- Tamper-evident audit logs (append-only, cryptographically protected)
- Audit log retention aligned with data retention
- Audit log accessibility for investigation and compliance

### Evidence Auditors Look For

- Database integrity configuration (constraints, triggers, referential integrity)
- Storage architecture documentation showing redundancy
- Data corruption detection and prevention mechanisms
- Transaction log configurations and monitoring
- Replication monitoring dashboards and alerting
- Data retention policies and automated enforcement
- Archival procedures and retrieval testing records
- Audit log configurations and sample log entries
- Storage capacity monitoring and alerting thresholds
- Evidence of storage integrity checks or verification procedures
- Backup procedures specifically for processing data stores

---

## Common Implementation Patterns

### Financial Processing Systems

For organizations processing financial transactions:
- Dual-entry accounting controls
- Batch total reconciliation (debit = credit)
- Four-eyes principle for manual processing adjustments
- Audit trail for all financial calculations
- Currency handling precision (appropriate decimal places)
- Regulatory reporting accuracy controls
- Statement generation and delivery verification

### Data Analytics and Reporting Platforms

For organizations that aggregate or transform data:
- ETL (Extract, Transform, Load) process monitoring and reconciliation
- Source-to-target data lineage documentation
- Data quality checks at each transformation stage
- Row count reconciliation across pipeline stages
- Data profiling and anomaly detection
- Report validation procedures before distribution

### API-Based Services

For organizations providing data or processing via APIs:
- Request validation and schema enforcement
- Response format validation against API contracts
- Idempotency controls for critical operations
- Rate limiting and throttling to protect processing integrity
- API versioning to prevent breaking changes
- Request and response logging for audit trail

### Batch Processing Systems

For organizations running batch processing jobs:
- Job dependency management and sequencing
- Checkpoint and restart capabilities
- Batch control totals and reconciliation
- Job completion verification before downstream processing
- Batch window monitoring and SLA tracking
- Failed job alerting and reprocessing procedures

---

## Common Gaps in Processing Integrity

| Gap | Impact | Remediation |
|-----|--------|-------------|
| No processing specifications documented | Cannot verify processing correctness | Document processing logic, business rules, expected behavior |
| Missing input validation | Invalid data enters the system and corrupts processing | Implement comprehensive input validation layer |
| No reconciliation procedures | Processing errors go undetected | Implement record count and total reconciliation at each processing stage |
| Insufficient error handling | Processing failures result in data loss or corruption | Implement robust error handling with logging, retry, and alerting |
| No output validation | Incorrect outputs delivered to customers | Implement pre-distribution validation checks |
| Missing audit trail | Cannot investigate processing issues or prove correctness | Implement comprehensive logging for all processing activities |
| No automated testing | Processing logic changes may introduce errors | Build automated test suites covering processing logic |

---

## Key Metrics for Processing Integrity

| Metric | Description | Typical Target |
|--------|-------------|----------------|
| Processing accuracy rate | Percentage of records processed without errors | > 99.99% |
| Input rejection rate | Percentage of inputs rejected by validation | Trending down (indicates improving input quality) |
| Processing completion rate | Percentage of batch jobs completing successfully | > 99.9% |
| Processing SLA compliance | Percentage of processing completed within SLA | > 99% |
| Output accuracy rate | Percentage of outputs delivered without errors | > 99.99% |
| Reconciliation exception rate | Percentage of reconciliations with discrepancies | < 0.1% |
| Processing error resolution time | Average time to resolve processing errors | < 4 hours for critical, < 24 hours for standard |
| Reprocessing rate | Percentage of transactions requiring reprocessing | < 0.5% |
