import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD, APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { SentryModule, SentryGlobalFilter } from '@sentry/nestjs/setup';
import { SentryContextInterceptor } from './sentry/sentry-context.interceptor';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AttachmentsModule } from './attachments/attachments.module';
import { AuthModule } from './auth/auth.module';
import { CommentsModule } from './comments/comments.module';
import { PeopleModule } from './people/people.module';
import { DeviceAgentModule } from './device-agent/device-agent.module';
import { awsConfig } from './config/aws.config';
import { betterAuthConfig } from './config/better-auth.config';
import { HealthModule } from './health/health.module';
import { OrganizationModule } from './organization/organization.module';
import { DataExportModule } from './data-export/data-export.module';
import { PoliciesModule } from './policies/policies.module';
import { RisksModule } from './risks/risks.module';
import { TasksModule } from './tasks/tasks.module';
import { EvidenceExportModule } from './tasks/evidence-export/evidence-export.module';
import { EvidenceTemplatesModule } from './evidence-templates/evidence-templates.module';
import { VendorsModule } from './vendors/vendors.module';
import { ContextModule } from './context/context.module';
import { TrustPortalModule } from './trust-portal/trust-portal.module';
import { ControlTemplateModule } from './framework-editor/control-template/control-template.module';
import { FrameworkEditorFrameworkModule } from './framework-editor/framework/framework.module';
import { FrameworkVersionsModule } from './framework-editor-versions/framework-versions.module';
import { FrameworksModule } from './frameworks/frameworks.module';
import { ControlsModule } from './controls/controls.module';
import { ControlTestsModule } from './control-tests/control-tests.module';
import { SignaturesModule } from './signatures/signatures.module';
import { PolicyTemplateModule } from './framework-editor/policy-template/policy-template.module';
import { RequirementModule } from './framework-editor/requirement/requirement.module';
import { TaskTemplateModule } from './framework-editor/task-template/task-template.module';
import { FindingTemplateModule } from './finding-template/finding-template.module';
import { FindingsModule } from './findings/findings.module';
import { QuestionnaireModule } from './questionnaire/questionnaire.module';
import { VectorStoreModule } from './vector-store/vector-store.module';
import { KnowledgeBaseModule } from './knowledge-base/knowledge-base.module';
import { SOAModule } from './soa/soa.module';
import { IntegrationPlatformModule } from './integration-platform/integration-platform.module';
import { CloudSecurityModule } from './cloud-security/cloud-security.module';
import { CloudPostureModule } from './cloud-posture/cloud-posture.module';
import { BrowserbaseModule } from './browserbase/browserbase.module';
import { TaskManagementModule } from './task-management/task-management.module';
import { AssistantChatModule } from './assistant-chat/assistant-chat.module';
import { TrainingModule } from './training/training.module';
import { LeadsModule } from './leads/leads.module';
import { AdminCustomersModule } from './admin-customers/admin-customers.module';
import { AdminDemoAccessModule } from './admin-demo-access/admin-demo-access.module';
import { CorrectiveActionsModule } from './corrective-actions/corrective-actions.module';
import { AuditProgramsModule } from './audit-programs/audit-programs.module';
import { AuditReportsModule } from './audit-reports/audit-reports.module';
import { AuditDashboardModule } from './audit-dashboard/audit-dashboard.module';
import { AuditTrailModule } from './audit-trail/audit-trail.module';
import { UsersModule } from './users/users.module';
import { IncidentsModule } from './incidents/incidents.module';
import { EvidenceFormsModule } from './evidence-forms/evidence-forms.module';
import { EvidenceLinksModule } from './evidence-links/evidence-links.module';
import { EvidenceBundlesModule } from './evidence-bundles/evidence-bundles.module';
import { OrgChartModule } from './org-chart/org-chart.module';
import { CsrdModule } from './csrd/csrd.module';
import { RolesModule } from './roles/roles.module';
import { AuditModule } from './audit/audit.module';
import { EmailModule } from './email/email.module';
import { StripeModule } from './stripe/stripe.module';
import { SecurityPenetrationTestsModule } from './security-penetration-tests/security-penetration-tests.module';
import { PlanBillingModule } from './plan-billing/plan-billing.module';
import { AiSystemsModule } from './ai-systems/ai-systems.module';
import { AnnexIvModule } from './annex-iv/annex-iv.module';
import { C2paModule } from './c2pa/c2pa.module';
import { CrosswalksModule } from './crosswalks/crosswalks.module';
import { FriaModule } from './fria/fria.module';
import { ResilienceProgrammesModule } from './resilience-programmes/resilience-programmes.module';
import { ShadowAiModule } from './shadow-ai/shadow-ai.module';
import { ProductsModule } from './products/products.module';
import { InternalClosuresModule } from './internal-closures/internal-closures.module';
import { AdsModule } from './ads/ads.module';
import { McpModule } from './mcp/mcp.module';
import { DemoSandboxModule } from './demo-sandbox/demo-sandbox.module';

@Module({
  imports: [
    // Must be first so the SentryGlobalFilter wraps everything that comes
    // after. Reads SENTRY_DSN from env (see apps/api/src/instrument.ts).
    SentryModule.forRoot(),
    ConfigModule.forRoot({
      isGlobal: true,
      // .env file is loaded manually in main.ts before NestJS starts
      load: [awsConfig, betterAuthConfig],
      validationOptions: {
        allowUnknown: true,
        abortEarly: true,
      },
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000, // 60 seconds
        limit: 100, // 100 requests per minute per IP
      },
    ]),
    AuthModule,
    OrganizationModule,
    DataExportModule,
    PeopleModule,
    RisksModule,
    VendorsModule,
    ContextModule,
    PoliciesModule,
    DeviceAgentModule,
    AttachmentsModule,
    TasksModule,
    EvidenceExportModule,
    EvidenceTemplatesModule,
    CommentsModule,
    HealthModule,
    TrustPortalModule,
    ControlTemplateModule,
    FrameworkEditorFrameworkModule,
    FrameworkVersionsModule,
    FrameworksModule,
    ControlsModule,
    ControlTestsModule,
    SignaturesModule,
    PolicyTemplateModule,
    RequirementModule,
    TaskTemplateModule,
    FindingTemplateModule,
    FindingsModule,
    QuestionnaireModule,
    VectorStoreModule,
    KnowledgeBaseModule,
    SOAModule,
    IntegrationPlatformModule,
    CloudSecurityModule,
    CloudPostureModule,
    BrowserbaseModule,
    TaskManagementModule,
    AssistantChatModule,
    TrainingModule,
    LeadsModule,
    AdminCustomersModule,
    AdminDemoAccessModule,
    CorrectiveActionsModule,
    AuditProgramsModule,
    AuditReportsModule,
    AuditDashboardModule,
    AuditTrailModule,
    UsersModule,
    IncidentsModule,
    EvidenceFormsModule,
    EvidenceLinksModule,
    EvidenceBundlesModule,
    OrgChartModule,
    CsrdModule,
    RolesModule,
    AuditModule,
    EmailModule,
    StripeModule,
    SecurityPenetrationTestsModule,
    PlanBillingModule,
    AiSystemsModule,
    AnnexIvModule,
    C2paModule,
    CrosswalksModule,
    FriaModule,
    ResilienceProgrammesModule,
    ShadowAiModule,
    ProductsModule,
    InternalClosuresModule,
    AdsModule,
    McpModule,
    DemoSandboxModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    // Catch-all filter that forwards uncaught exceptions to Sentry.
    // Honors all matproof's existing exception filters (BadRequest /
    // NotFound etc. still flow through Nest's default formatting); this
    // just ensures unexpected throws also reach Sentry.
    {
      provide: APP_FILTER,
      useClass: SentryGlobalFilter,
    },
    // Attribute every Sentry event to the authenticated user/org so
    // errors are triagable without having to dig through request logs.
    // HybridAuthGuard populates the relevant request fields first.
    {
      provide: APP_INTERCEPTOR,
      useClass: SentryContextInterceptor,
    },
  ],
})
export class AppModule {}
