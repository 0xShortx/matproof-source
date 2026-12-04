-- Restore the official ISO/IEC 27001:2022 identity on the ISO 27001 catalogue.
--
-- Reported by a prospect's auditor on 2026-09-04: "Die Controls, bzw. deren
-- Titel/Beschreibung stimmen nicht mit ISO 27001:2022 ueberein". He was right
-- about the requirement table. Three defects:
--
--  1. Every requirement carried its *category* in "name" ("A.5.15
--     Organizational Controls") and the official control title in
--     "description" ("Access control"). The table renders "name" as the title,
--     so the app showed category labels where the standard's control titles
--     belong, and "identifier" was empty on 115 of 120 rows.
--  2. Six Annex A titles used pre-2022 wording (A.5.24, A.5.34, A.6.6, A.7.14,
--     A.8.14, A.8.34).
--  3. The Clause 4-10 set was 2013-shaped: Clause 10 was in the 2013 order
--     (10.1 Nonconformity / 10.2 Continual improvement; 2022 reverses these),
--     9.1 was split into a 9.1.1/9.1.2 pair that 27001 does not have, and
--     6.2 and 6.3 were missing entirely.
--
-- After this migration each row carries:
--   identifier  the clause or Annex A number, e.g. "A.5.15"
--   name        the official ISO/IEC 27001:2022 title, e.g. "Access control"
--   description the control statement (Annex A) or a short clause statement
--   module      the Annex A theme or the parent clause, used for grouping
--   sortOrder   numeric order, so 4.1 precedes A.5.1 and A.5.2 precedes A.5.15
--
-- Rows are addressed by primary key and keep the subject they already carry,
-- so the 15+ RequirementMaps per row stay semantically correct. Clause 10 is
-- corrected by moving the *number* onto the row that already holds that
-- subject, not by renaming rows in place.
--
-- Two rows are deliberately left as they are:
--   frk_rq_68b59f4c9739efdb63dd807e  "ISO Requirement" / "Everything ISO"
--     a legacy placeholder with 15 RequirementMaps to per-org "ISO" controls
--     that have policies attached. Removing it would delete customer links, so
--     it needs its own cleanup with those controls.
--   frk_rq_681ed11ec29b25b1192e96f6  "Evaluation of compliance"
--     ISO 9001/14001 wording, not a clause of ISO/IEC 27001:2022. Retitled
--     honestly and left without a 2022 number for the same reason.
--
-- Source of truth: packages/db/prisma/seed/catalogs/iso27001-2022.json
-- Idempotent: re-running writes the same values.

UPDATE "FrameworkEditorRequirement" AS r
SET "identifier"  = v.identifier,
    "name"        = v.name,
    "description" = v.description,
    "module"      = v.module,
    "sortOrder"   = v."sortOrder",
    "updatedAt"   = NOW()
FROM (
  VALUES
    ('frk_rq_681ecca11f8e93d33110f582', '4.1', 'Understanding the organization and its context', 'Understanding the organization and its context', '4 Context of the organization', 40100),
    ('frk_rq_681eccda0b0048baacc8384f', '4.2', 'Understanding the needs and expectations of interested parties', 'Understanding the needs and expectations of interested parties', '4 Context of the organization', 40200),
    ('frk_rq_681eccf8ea16a6a8c71b2043', '4.3', 'Determining the scope of the information security management system', 'Determining the scope of the information security management system', '4 Context of the organization', 40300),
    ('frk_rq_681ecea78867657c2a877498', '4.4', 'Information security management system', 'Establish, implement, maintain and continually improve an ISMS in accordance with the requirements of this document.', '4 Context of the organization', 40400),
    ('frk_rq_681ecec3bacaf5ec71310399', '5.1', 'Leadership and commitment', 'Leadership and commitment', '5 Leadership', 50100),
    ('frk_rq_681eced25693b9ef01953cda', '5.2', 'Policy', 'Information security policy.', '5 Leadership', 50200),
    ('frk_rq_681ecee267499cb4e89dd597', '5.3', 'Organizational roles, responsibilities and authorities', 'Organizational roles, responsibilities and authorities', '5 Leadership', 50300),
    ('frk_rq_681ecef18eb5fc1de4b36922', '6.1.1', 'General', 'Actions to address risks and opportunities - general requirements.', '6 Planning', 60101),
    ('frk_rq_681ecf02da21ed278b8719a3', '6.1.2', 'Information security risk assessment', 'Information security risk assessment', '6 Planning', 60102),
    ('frk_rq_681ecf0edd81451c5d7f942e', '6.1.3', 'Information security risk treatment', 'Information security risk treatment', '6 Planning', 60103),
    ('frk_rq_681ed058cb46f0ca43f4ac04', '7.1', 'Resources', 'Resources', '7 Support', 70100),
    ('frk_rq_681ed06702eb40f21d9c3280', '7.2', 'Competence', 'Competence', '7 Support', 70200),
    ('frk_rq_681ed079b20c266ed3bcae4e', '7.3', 'Awareness', 'Awareness', '7 Support', 70300),
    ('frk_rq_681ed083826218fefed135f7', '7.4', 'Communication', 'Communication', '7 Support', 70400),
    ('frk_rq_681ed09f0d780a205029c6f8', '7.5.1', 'General', 'Documented information - general requirements.', '7 Support', 70501),
    ('frk_rq_681ed0aa105e90005119af94', '7.5.2', 'Creating and updating', 'Documented information - creating and updating.', '7 Support', 70502),
    ('frk_rq_681ed0bfb77656558d34e07c', '7.5.3', 'Control of documented information', 'Control of documented information', '7 Support', 70503),
    ('frk_rq_681ed0d7a55af6c0b644188b', '8.1', 'Operational planning and control', 'Operational planning and control', '8 Operation', 80100),
    ('frk_rq_681ed0e87f1d7e373d990d48', '8.2', 'Information security risk assessment', 'Perform information security risk assessments at planned intervals and when significant changes occur.', '8 Operation', 80200),
    ('frk_rq_681ed0f93b445441d7092481', '8.3', 'Information security risk treatment', 'Implement the information security risk treatment plan.', '8 Operation', 80300),
    ('frk_rq_681ed1090eab65d82db8ba3e', '9.1', 'Monitoring, measurement, analysis and evaluation', 'Monitoring, measurement, analysis and evaluation', '9 Performance evaluation', 90100),
    ('frk_rq_681ed1295a639db1210e9237', '9.2', 'Internal audit', 'Internal audit', '9 Performance evaluation', 90200),
    ('frk_rq_681ed13272f6276ce54c2e23', '9.3', 'Management review', 'Management review', '9 Performance evaluation', 90300),
    ('frk_rq_681ed11ec29b25b1192e96f6', '', 'Evaluation of compliance', 'Legacy entry. Not a clause of ISO/IEC 27001:2022; retained because controls are mapped to it.', '9 Performance evaluation', 99999),
    ('frk_rq_681ed1525f18dab66c1a2203', '10.1', 'Continual improvement', 'Continual improvement', '10 Improvement', 100100),
    ('frk_rq_681ed1433a712ae09dc7633b', '10.2', 'Nonconformity and corrective action', 'Nonconformity and corrective action', '10 Improvement', 100200),
    ('frk_rq_681ed16583aa68b76c80917a', 'A.5.1', 'Policies for information security', 'Information security policy and topic-specific policies shall be defined, approved by management, published, communicated to and acknowledged by relevant personnel and relevant interested parties, and reviewed at planned intervals and if significant changes occur.', 'A.5 Organizational controls', 150100),
    ('frk_rq_681ed173c4617d8242804d37', 'A.5.2', 'Information security roles and responsibilities', 'Information security roles and responsibilities shall be defined and allocated according to the organization needs', 'A.5 Organizational controls', 150200),
    ('frk_rq_681ed17f36423e887ec130f6', 'A.5.3', 'Segregation of duties', 'Conflicting duties and conflicting areas of responsibility shall be segregated.', 'A.5 Organizational controls', 150300),
    ('frk_rq_681ed1946de8b1beb5d5b987', 'A.5.4', 'Management responsibilities', 'Management shall require all personnel to apply information security in accordance with the established information security policy, topic-specific policies and procedures of the organization.', 'A.5 Organizational controls', 150400),
    ('frk_rq_681ed1ac19e3e7e1aef48517', 'A.5.5', 'Contact with authorities', 'The organization shall establish and maintain contact with relevant authorities.', 'A.5 Organizational controls', 150500),
    ('frk_rq_681ed1d5f29a33fa8735d51c', 'A.5.6', 'Contact with special interest groups', 'The organization shall establish and maintain contact with special interest groups or other specialist security forums and professional associations.', 'A.5 Organizational controls', 150600),
    ('frk_rq_681ed1e1ad96b7f5e1659cab', 'A.5.7', 'Threat intelligence', 'Information relating to information security threats shall be collected and analysed to produce threat intelligence.', 'A.5 Organizational controls', 150700),
    ('frk_rq_681ed1f09741eeebee147fcb', 'A.5.8', 'Information security in project management', 'Information security shall be integrated into project management.', 'A.5 Organizational controls', 150800),
    ('frk_rq_681ed1fe624cd14c34876ee8', 'A.5.9', 'Inventory of information and other associated assets', 'An inventory of information and other associated assets, including owners, shall be developed and maintained.', 'A.5 Organizational controls', 150900),
    ('frk_rq_681ed20a3f7335dd1ec64b6c', 'A.5.10', 'Acceptable use of information and other associated assets', 'Rules for the acceptable use and procedures for handling information and other associated assets shall be identified, documented and implemented.', 'A.5 Organizational controls', 151000),
    ('frk_rq_681ed2170cb1b15f842b6f6d', 'A.5.11', 'Return of assets', 'Personnel and other interested parties as appropriate shall return all the organization''s assets in their possession upon change or termination of their employment, contract or agreement.', 'A.5 Organizational controls', 151100),
    ('frk_rq_681ed2229fa221e338501d51', 'A.5.12', 'Classification of information', 'Information shall be classified according to the information security needs of the organization based on confidentiality, integrity, availability and relevant interested party requirements.', 'A.5 Organizational controls', 151200),
    ('frk_rq_681ed2314f568a3e5c3f1fbf', 'A.5.13', 'Labelling of information', 'An appropriate set of procedures for information labelling shall be developed and implemented in accordance with the information classification scheme adopted by the organization.', 'A.5 Organizational controls', 151300),
    ('frk_rq_681ed23c61c97af7967b50c2', 'A.5.14', 'Information transfer', 'Information transfer rules, procedures, or agreements shall be in place for all types of transfer facilities within the organization and between the organization and other parties.', 'A.5 Organizational controls', 151400),
    ('frk_rq_681ed24aa0809f09c4d22256', 'A.5.15', 'Access control', 'Rules to control physical and logical access to information and other associated assets shall be established and implemented based on business and information security requirements.', 'A.5 Organizational controls', 151500),
    ('frk_rq_681ed261918bb47df6590dac', 'A.5.16', 'Identity management', 'The full life cycle of identities shall be managed.', 'A.5 Organizational controls', 151600),
    ('frk_rq_681ed277348377c5b5f81649', 'A.5.17', 'Authentication information', 'Allocation and management of authentication information shall be controlled by a management process, including advising personnel on the appropriate handling of authentication information.', 'A.5 Organizational controls', 151700),
    ('frk_rq_681ed2893326942f0ac88d81', 'A.5.18', 'Access rights', 'Access rights to information and other associated assets shall be provisioned, reviewed, modified and removed in accordance with the organization''s topic-specific policy on and rules for access control.', 'A.5 Organizational controls', 151800),
    ('frk_rq_681ed29613b703c7f368ffdc', 'A.5.19', 'Information security in supplier relationships', 'Processes and procedures shall be defined and implemented to manage the information security risks associated with the use of supplier''s products or services.', 'A.5 Organizational controls', 151900),
    ('frk_rq_681ed2a8bda2e236fbc46492', 'A.5.20', 'Addressing information security within supplier agreements', 'Relevant information security requirements shall be established and agreed with each supplier based on the type of supplier relationship.', 'A.5 Organizational controls', 152000),
    ('frk_rq_681ed2be08112d94334bd319', 'A.5.21', 'Managing information security in the ICT supply chain', 'Processes and procedures shall be defined and implemented to manage the information security risks associated with the ICT products and services supply chain.', 'A.5 Organizational controls', 152100),
    ('frk_rq_681ed2c844494f7d1b01fa45', 'A.5.22', 'Monitoring, review and change management of supplier services', 'The organization shall regularly monitor, review, evaluate and manage change in supplier information security practices and service delivery.', 'A.5 Organizational controls', 152200),
    ('frk_rq_681ed2e32d00654588c5103f', 'A.5.23', 'Information security for use of cloud services', 'Processes for acquisition, use, management and exit from cloud services shall be established in accordance with the organization''s information security requirements.', 'A.5 Organizational controls', 152300),
    ('frk_rq_681ed2f378d4fbe2e39f5f76', 'A.5.24', 'Information security incident management planning and preparation', 'The organization shall plan and prepare for managing information security incidents by defining, establishing and communicating information security incident management processes, roles and responsibilities', 'A.5 Organizational controls', 152400),
    ('frk_rq_681ed30003a95e3808397d6d', 'A.5.25', 'Assessment and decision on information security events', 'The organization shall assess information security events and decide if they are to be categorized as information security incidents.', 'A.5 Organizational controls', 152500),
    ('frk_rq_681ed3455f6b6695283a7c72', 'A.5.26', 'Response to information security incidents', 'Information security incidents shall be responded to in accordance with the documented procedures.', 'A.5 Organizational controls', 152600),
    ('frk_rq_681ed35d6330398a089100c1', 'A.5.27', 'Learning from information security incidents', 'Knowledge gained from information security incidents shall be used to strengthen and improve the information security controls.', 'A.5 Organizational controls', 152700),
    ('frk_rq_681ed36f9d1446b067a4990d', 'A.5.28', 'Collection of evidence', 'The organization shall establish and implement procedures for the identification, collection, acquisition and preservation of evidence related to information security events.', 'A.5 Organizational controls', 152800),
    ('frk_rq_681ed37df872af70c5430e7f', 'A.5.29', 'Information security during disruption', 'The organization shall plan how to maintain information security at an appropriate level during disruption.', 'A.5 Organizational controls', 152900),
    ('frk_rq_681ed38c0abdd2731880fa6e', 'A.5.30', 'ICT readiness for business continuity', 'ICT readiness shall be planned, implemented, maintained and tested based on business continuity objectives and ICT continuity requirements.', 'A.5 Organizational controls', 153000),
    ('frk_rq_681ed39e1c2f759d433992a7', 'A.5.31', 'Legal, statutory, regulatory and contractual requirements', 'Legal, statutory, regulatory and contractual requirements relevant to information security and the organization''s approach to meet these requirements shall be identified, documented and kept up to date.', 'A.5 Organizational controls', 153100),
    ('frk_rq_681ed3ad17d5f7844774977a', 'A.5.32', 'Intellectual property rights', 'The organization shall implement appropriate procedures to protect intellectual property rights.', 'A.5 Organizational controls', 153200),
    ('frk_rq_681ed3b87e88e0a249c2098a', 'A.5.33', 'Protection of records', 'Records shall be protected from loss, destruction, falsification, unauthorized access and unauthorized release.', 'A.5 Organizational controls', 153300),
    ('frk_rq_681ed3c23adb2d4461dc09da', 'A.5.34', 'Privacy and protection of PII', 'The organization shall identify and meet the requirements regarding the preservation of privacy and protection of PII according to applicable laws and regulations and contractual requirements.', 'A.5 Organizational controls', 153400),
    ('frk_rq_681ed3d0342b5d531935cd62', 'A.5.35', 'Independent review of information security', 'The organization''s approach to managing information security and its implementation including people, processes and technologies shall be reviewed independently at planned intervals, or when significant changes occur.', 'A.5 Organizational controls', 153500),
    ('frk_rq_681ed3dc1663fa62052ef548', 'A.5.36', 'Compliance with policies, rules and standards for information security', 'Compliance with the organization''s information security policy, topic-specific policies, rules and standards shall be regularly reviewed.', 'A.5 Organizational controls', 153600),
    ('frk_rq_681ed3e78e9b73cb6b279906', 'A.5.37', 'Documented operating procedures', 'Operating procedures for information processing facilities shall be documented and made available to personnel who need them.', 'A.5 Organizational controls', 153700),
    ('frk_rq_681ed3f78f28fba67dedc302', 'A.6.1', 'Screening', 'Background verification checks on all candidates to become personnel shall be carried out prior to joining the organization and on an ongoing basis taking into consideration applicable laws, regulations and ethics and be proportional to the business requirements, the classification of the information to be accessed and the perceived risks.', 'A.6 People controls', 160100),
    ('frk_rq_681ed4019aa553be924ee291', 'A.6.2', 'Terms and conditions of employment', 'The employment contractual agreements shall state the personnel''s and the organization''s responsibilities for information security.', 'A.6 People controls', 160200),
    ('frk_rq_681ed40ec3b505552b76ce5f', 'A.6.3', 'Information security awareness, education and training', 'Personnel of the organization and relevant interested parties shall receive appropriate information security awareness, education and training and regular updates of the organization''s information security policy, topic-specific policies and procedures, as relevant for their job function.', 'A.6 People controls', 160300),
    ('frk_rq_681ed417c678d6e4a72ecc21', 'A.6.4', 'Disciplinary process', 'A disciplinary process shall be formalized and communicated to take actions against personnel and other relevant interested parties who have committed an information security policy violation.', 'A.6 People controls', 160400),
    ('frk_rq_681ed423b43ec990bbd5f3b5', 'A.6.5', 'Responsibilities after termination or change of employment', 'Information security responsibilities and duties that remain valid after termination or change of employment shall be defined, enforced and communicated to relevant personnel and other interested parties.', 'A.6 People controls', 160500),
    ('frk_rq_681ed4316c72a80ff5d1fdc6', 'A.6.6', 'Confidentiality or non-disclosure agreements', 'Confidentiality or non-disclosure agreements reflecting the organization''s needs for the protection of information shall be identified, documented, regularly reviewed and signed by personnel and other relevant interested parties.', 'A.6 People controls', 160600),
    ('frk_rq_681ed43f84399c54accb82b9', 'A.6.7', 'Remote working', 'Security measures shall be implemented when personnel are working remotely to protect information accessed, processed or stored outside the organization''s premises.', 'A.6 People controls', 160700),
    ('frk_rq_681ed448a7cfe00afd2b0a19', 'A.6.8', 'Information security event reporting', 'The organization shall provide a mechanism for personnel to report observed or suspected information security events through appropriate channels in a timely manner.', 'A.6 People controls', 160800),
    ('frk_rq_681ed45b92c3b3f329d3858f', 'A.7.1', 'Physical security perimeters', 'Security perimeters shall be defined and used to protect areas that contain information and other associated assets.', 'A.7 Physical controls', 170100),
    ('frk_rq_681ed46ff23ef8614d7f3042', 'A.7.2', 'Physical entry', 'Secure areas shall be protected by appropriate entry controls and access points.', 'A.7 Physical controls', 170200),
    ('frk_rq_681ed47bac3dee3588290b04', 'A.7.3', 'Securing offices, rooms and facilities', 'Physical security for offices, rooms and facilities shall be designed and implemented.', 'A.7 Physical controls', 170300),
    ('frk_rq_681ed48f152068a490f317ac', 'A.7.4', 'Physical security monitoring', 'Premises shall be continuously monitored for unauthorized physical access.', 'A.7 Physical controls', 170400),
    ('frk_rq_681ed61f357c7bf776300aa7', 'A.7.5', 'Protecting against physical and environmental threats', 'Protection against physical and environmental threats, such as natural disasters and other intentional or unintentional physical threats to infrastructure shall be designed and implemented.', 'A.7 Physical controls', 170500),
    ('frk_rq_681ed62a1ad145f4554d4068', 'A.7.6', 'Working in secure areas', 'Security measures for working in secure areas shall be designed and implemented.', 'A.7 Physical controls', 170600),
    ('frk_rq_681ed6347b1e6eea717482ca', 'A.7.7', 'Clear desk and clear screen', 'Clear desk rules for papers and removable storage media and clear screen rules for information processing facilities shall be defined and appropriately enforced.', 'A.7 Physical controls', 170700),
    ('frk_rq_681ed6497c1e390fe89f0dfa', 'A.7.8', 'Equipment siting and protection', 'Equipment shall be sited securely and protected.', 'A.7 Physical controls', 170800),
    ('frk_rq_681ed651d81e6c51934134bc', 'A.7.9', 'Security of assets off-premises', 'Off-site assets shall be protected.', 'A.7 Physical controls', 170900),
    ('frk_rq_681ed65bb490440ea4f3b552', 'A.7.10', 'Storage media', 'Storage media shall be managed through their life cycle of acquisition, use, transportation and disposal in accordance with the organization''s classification scheme and handling requirements.', 'A.7 Physical controls', 171000),
    ('frk_rq_681ed663b850258024b0b236', 'A.7.11', 'Supporting utilities', 'Information processing facilities shall be protected from power failures and other disruptions caused by failures in supporting utilities.', 'A.7 Physical controls', 171100),
    ('frk_rq_681ed66d77af963d9763adeb', 'A.7.12', 'Cabling security', 'Cables carrying power, data or supporting information services shall be protected from interception, interference or damage.', 'A.7 Physical controls', 171200),
    ('frk_rq_681ed6761e8f45c900e60be3', 'A.7.13', 'Equipment maintenance', 'Equipment shall be maintained correctly to ensure availability, integrity and confidentiality of information.', 'A.7 Physical controls', 171300),
    ('frk_rq_681ed686b626f985dac54c52', 'A.7.14', 'Secure disposal or re-use of equipment', 'Items of equipment containing storage media shall be verified to ensure that any sensitive data and licensed software has been removed or securely overwritten prior to disposal or re-use.', 'A.7 Physical controls', 171400),
    ('frk_rq_681ed69ce5f84cf315240f7a', 'A.8.1', 'User endpoint devices', 'Information stored on, processed by or accessible via user endpoint devices shall be protected.', 'A.8 Technological controls', 180100),
    ('frk_rq_681ed6a5d1683d54c08f7084', 'A.8.2', 'Privileged access rights', 'The allocation and use of privileged access rights shall be restricted and managed.', 'A.8 Technological controls', 180200),
    ('frk_rq_681ed6afecd253fe6c3c060a', 'A.8.3', 'Information access restriction', 'Access to information and other associated assets shall be restricted in accordance with the established topic-specific policy on access control.', 'A.8 Technological controls', 180300),
    ('frk_rq_681ed6ba79910ff5b9c7d76f', 'A.8.4', 'Access to source code', 'Read and write access to source code, development tools and software libraries shall be appropriately managed.', 'A.8 Technological controls', 180400),
    ('frk_rq_681ed6c7eee985561d1f4d9b', 'A.8.5', 'Secure authentication', 'Secure authentication technologies and procedures shall be implemented based on information access restrictions and the topic-specific policy on access control.', 'A.8 Technological controls', 180500),
    ('frk_rq_681ed6d277a609269207598d', 'A.8.6', 'Capacity management', 'The use of resources shall be monitored and adjusted in line with current and expected capacity requirements.', 'A.8 Technological controls', 180600),
    ('frk_rq_681ed6dc2a941d8ed887fa01', 'A.8.7', 'Protection against malware', 'Protection against malware shall be implemented and supported by appropriate user awareness.', 'A.8 Technological controls', 180700),
    ('frk_rq_681ed6eab8348ae42e9622d2', 'A.8.8', 'Management of technical vulnerabilities', 'Information about technical vulnerabilities of information systems in use shall be obtained, the organization''s exposure to such vulnerabilities shall be evaluated and appropriate measures shall be taken.', 'A.8 Technological controls', 180800),
    ('frk_rq_681ed6f360678a6cf25345b2', 'A.8.9', 'Configuration management', 'Configurations, including security configurations, of hardware, software, services and networks shall be established, documented, implemented, monitored and reviewed.', 'A.8 Technological controls', 180900),
    ('frk_rq_681ed6fbb7447647d630bfac', 'A.8.10', 'Information deletion', 'Information stored in information systems, devices or in any other storage media shall be deleted when no longer required.', 'A.8 Technological controls', 181000),
    ('frk_rq_681ed70245119fe4e1943d4a', 'A.8.11', 'Data masking', 'Data masking shall be used in accordance with the organization''s topic-specific policy on access control and other related topic-specific policies, and business requirements, taking applicable legislation into consideration.', 'A.8 Technological controls', 181100),
    ('frk_rq_681ed70cd5e3fc570dd75770', 'A.8.12', 'Data leakage prevention', 'Data leakage prevention measures shall be applied to systems, networks and any other devices that process, store or transmit sensitive information.', 'A.8 Technological controls', 181200),
    ('frk_rq_681ed713c378baffc34d25f5', 'A.8.13', 'Information backup', 'Backup copies of information, software and systems shall be maintained and regularly tested in accordance with the agreed topic-specific policy on backup.', 'A.8 Technological controls', 181300),
    ('frk_rq_681ed71f9deddd61109308dd', 'A.8.14', 'Redundancy of information processing facilities', 'Information processing facilities shall be implemented with redundancy sufficient to meet availability requirements.', 'A.8 Technological controls', 181400),
    ('frk_rq_681ed7326db82252ea6faa67', 'A.8.15', 'Logging', 'Logs that record activities, exceptions, faults and other relevant events shall be produced, stored, protected and analysed.', 'A.8 Technological controls', 181500),
    ('frk_rq_681ed739dc6d14f4ad5d95d2', 'A.8.16', 'Monitoring activities', 'Networks, systems and applications shall be monitored for anomalous behaviour and appropriate actions taken to evaluate potential information security incidents.', 'A.8 Technological controls', 181600),
    ('frk_rq_681ed74124bbe51a72d0c154', 'A.8.17', 'Clock synchronization', 'The clocks of information processing systems used by the organization shall be synchronized to approved time sources.', 'A.8 Technological controls', 181700),
    ('frk_rq_681ed748dab9fd6d58f20964', 'A.8.18', 'Use of privileged utility programs', 'The use of utility programs that can be capable of overriding system and application controls shall be restricted and tightly controlled.', 'A.8 Technological controls', 181800),
    ('frk_rq_681ed7532959ec62c8ae815c', 'A.8.19', 'Installation of software on operational systems', 'Procedures and measures shall be implemented to securely manage software installation on operational systems.', 'A.8 Technological controls', 181900),
    ('frk_rq_681ed76e19cca49a6ac49bf8', 'A.8.20', 'Networks security', 'Networks and network devices shall be secured, managed and controlled to protect information in systems and applications.', 'A.8 Technological controls', 182000),
    ('frk_rq_681ed7794b363009725bab5b', 'A.8.21', 'Security of network services', 'Security mechanisms, service levels and service requirements of network services shall be identified, implemented and monitored.', 'A.8 Technological controls', 182100),
    ('frk_rq_681ed781b79f824466be5394', 'A.8.22', 'Segregation of networks', 'Groups of information services, users and information systems shall be segregated in the organization''s networks.', 'A.8 Technological controls', 182200),
    ('frk_rq_681ed789b359f075b12e20c0', 'A.8.23', 'Web filtering', 'Access to external websites shall be managed to reduce exposure to malicious content.', 'A.8 Technological controls', 182300),
    ('frk_rq_681ed7901ab04aa5a1d27890', 'A.8.24', 'Use of cryptography', 'Rules for the effective use of cryptography, including cryptographic key management, shall be defined and implemented.', 'A.8 Technological controls', 182400),
    ('frk_rq_681ed799ca7b40e2d8ed55ba', 'A.8.25', 'Secure development life cycle', 'Rules for the secure development of software and systems shall be established and applied.', 'A.8 Technological controls', 182500),
    ('frk_rq_681ed7b407395dfc68ff955d', 'A.8.26', 'Application security requirements', 'Information security requirements shall be identified, specified and approved when developing or acquiring applications.', 'A.8 Technological controls', 182600),
    ('frk_rq_681ed7c75e421b346480e046', 'A.8.27', 'Secure system architecture and engineering principles', 'Principles for engineering secure systems shall be established, documented, maintained and applied to any information system development activities.', 'A.8 Technological controls', 182700),
    ('frk_rq_681ed7ce83ab2029a9dc414c', 'A.8.28', 'Secure coding', 'Secure coding principles shall be applied to software development.', 'A.8 Technological controls', 182800),
    ('frk_rq_681ed7d719388daff946a68d', 'A.8.29', 'Security testing in development and acceptance', 'Security testing processes shall be defined and implemented in the development life cycle.', 'A.8 Technological controls', 182900),
    ('frk_rq_681ed7de305465fe226fc39d', 'A.8.30', 'Outsourced development', 'The organization shall direct, monitor and review the activities related to outsourced system development.', 'A.8 Technological controls', 183000),
    ('frk_rq_681ed7e50f718eb161dd5605', 'A.8.31', 'Separation of development, test and production environments', 'Development, testing and production environments shall be separated and secured.', 'A.8 Technological controls', 183100),
    ('frk_rq_681ed80ab572359972e06ace', 'A.8.32', 'Change management', 'Changes to information processing facilities and information systems shall be subject to change management procedures.', 'A.8 Technological controls', 183200),
    ('frk_rq_681ed813388d3297b3ed3e73', 'A.8.33', 'Test information', 'Test information shall be appropriately selected, protected and managed.', 'A.8 Technological controls', 183300),
    ('frk_rq_681ed81d5e01d43ada52ffae', 'A.8.34', 'Protection of information systems during audit testing', 'Audit tests and other assurance activities involving assessment of operational systems shall be planned and agreed between the tester and appropriate management.', 'A.8 Technological controls', 183400)
) AS v(id, identifier, name, description, module, "sortOrder")
WHERE r.id = v.id
  AND r."frameworkId" = 'frk_681ecc34e85064efdbb76993';

-- Clauses 6.2 and 6.3 exist in the 2022 edition and were absent.
INSERT INTO "FrameworkEditorRequirement"
  (id, "frameworkId", identifier, name, description, module, "sortOrder")
VALUES
    ('frk_rq_iso27001x2022xclause62', 'frk_681ecc34e85064efdbb76993', '6.2', 'Information security objectives and planning to achieve them', 'Establish information security objectives at relevant functions and levels, and plan how to achieve them.', '6 Planning', 60200),
    ('frk_rq_iso27001x2022xclause63', 'frk_681ecc34e85064efdbb76993', '6.3', 'Planning of changes', 'When the organization determines the need for changes to the ISMS, the changes shall be carried out in a planned manner.', '6 Planning', 60300)
ON CONFLICT (id) DO NOTHING;

-- The framework blurb read "ISO 27001", which is the one thing the reader
-- already knows. Name the edition: it is the first question an auditor asks.
UPDATE "FrameworkEditorFramework"
SET "description" = 'ISO/IEC 27001:2022 - Information security management systems. Covers Clauses 4 to 10 and all 93 Annex A controls of the 2022 edition.',
    "version"     = '2022',
    "updatedAt"   = NOW()
WHERE id = 'frk_681ecc34e85064efdbb76993';

-- FrameworkVersion 1.0.0 snapshots the requirement rows, and every ISO 27001
-- FrameworkInstance is pinned to it. Refreshing that snapshot in the same
-- transaction keeps the pin truthful and stops the corrected rows from
-- surfacing to customers as a phantom "update available" diff. There is only
-- one published version and its manifest recorded the defect, not a released
-- catalogue change, so it is repaired rather than superseded.
UPDATE "FrameworkVersion" fv
SET manifest = jsonb_set(
      jsonb_set(
        fv.manifest::jsonb,
        '{framework,description}', to_jsonb('ISO/IEC 27001:2022 - Information security management systems. Covers Clauses 4 to 10 and all 93 Annex A controls of the 2022 edition.'::text), true
      ),
      '{requirements}',
      (
        SELECT coalesce(jsonb_agg(jsonb_build_object(
                 'id', r.id,
                 'identifier', r.identifier,
                 'name', r.name,
                 'description', r.description
               ) ORDER BY r."sortOrder" NULLS LAST, r.identifier), '[]'::jsonb)
        FROM "FrameworkEditorRequirement" r
        WHERE r."frameworkId" = 'frk_681ecc34e85064efdbb76993'
      ),
      true
    )
WHERE fv."frameworkId" = 'frk_681ecc34e85064efdbb76993';
