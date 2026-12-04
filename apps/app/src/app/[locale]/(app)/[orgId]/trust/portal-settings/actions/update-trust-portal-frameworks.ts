'use server';

import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { headers } from 'next/headers';

interface UpdateTrustPortalFrameworksParams {
  orgId: string;
  soc2type1?: boolean;
  soc2type2?: boolean;
  iso27001?: boolean;
  iso42001?: boolean;
  gdpr?: boolean;
  hipaa?: boolean;
  pcidss?: boolean;
  nen7510?: boolean;
  iso9001?: boolean;
  dora?: boolean;
  nis2?: boolean;
  nistcsf?: boolean;
  euaiact?: boolean;
  cra?: boolean;
  bafinmarisk?: boolean;
  csrd?: boolean;
  soc2type1Status?: 'started' | 'in_progress' | 'compliant';
  soc2type2Status?: 'started' | 'in_progress' | 'compliant';
  iso27001Status?: 'started' | 'in_progress' | 'compliant';
  iso42001Status?: 'started' | 'in_progress' | 'compliant';
  gdprStatus?: 'started' | 'in_progress' | 'compliant';
  hipaaStatus?: 'started' | 'in_progress' | 'compliant';
  pcidssStatus?: 'started' | 'in_progress' | 'compliant';
  nen7510Status?: 'started' | 'in_progress' | 'compliant';
  iso9001Status?: 'started' | 'in_progress' | 'compliant';
  doraStatus?: 'started' | 'in_progress' | 'compliant';
  nis2Status?: 'started' | 'in_progress' | 'compliant';
  nistcsfStatus?: 'started' | 'in_progress' | 'compliant';
  euaiactStatus?: 'started' | 'in_progress' | 'compliant';
  craStatus?: 'started' | 'in_progress' | 'compliant';
  bafinmariskStatus?: 'started' | 'in_progress' | 'compliant';
  csrdStatus?: 'started' | 'in_progress' | 'compliant';
}

export async function updateTrustPortalFrameworks({
  orgId,
  soc2type1,
  soc2type2,
  iso27001,
  iso42001,
  gdpr,
  hipaa,
  pcidss,
  nen7510,
  iso9001,
  dora,
  nis2,
  nistcsf,
  euaiact,
  cra,
  bafinmarisk,
  csrd,
  iso9001Status,
  soc2type1Status,
  soc2type2Status,
  iso27001Status,
  iso42001Status,
  gdprStatus,
  hipaaStatus,
  pcidssStatus,
  nen7510Status,
  doraStatus,
  nis2Status,
  nistcsfStatus,
  euaiactStatus,
  craStatus,
  bafinmariskStatus,
  csrdStatus,
}: UpdateTrustPortalFrameworksParams) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.session.activeOrganizationId) {
    throw new Error('Not authenticated');
  }

  const trustPortal = await db.trust.findUnique({
    where: {
      organizationId: orgId,
    },
  });

  if (!trustPortal) {
    throw new Error('Trust portal not found');
  }

  // Validate: frameworks set to 'compliant' must have a certificate uploaded
  const frameworkStatusMap: Record<string, string | undefined> = {
    soc2_type1: soc2type1Status,
    soc2_type2: soc2type2Status,
    iso_27001: iso27001Status,
    iso_42001: iso42001Status,
    gdpr: gdprStatus,
    hipaa: hipaaStatus,
    pci_dss: pcidssStatus,
    nen_7510: nen7510Status,
    iso_9001: iso9001Status,
    dora: doraStatus,
    nis2: nis2Status,
    nistcsf: nistcsfStatus,
    euaiact: euaiactStatus,
    cra: craStatus,
    bafinmarisk: bafinmariskStatus,
    csrd: csrdStatus,
  };

  const newCompliantFrameworks = Object.entries(frameworkStatusMap)
    .filter(([, status]) => status === 'compliant')
    .map(([framework]) => framework);

  if (newCompliantFrameworks.length > 0) {
    const existingCertificates = await db.trustResource.findMany({
      where: {
        organizationId: orgId,
        framework: { in: newCompliantFrameworks as any },
      },
      select: { framework: true },
    });

    const certifiedFrameworks = new Set(existingCertificates.map((c) => c.framework));
    const missingCertificates = newCompliantFrameworks.filter(
      (fw) => !certifiedFrameworks.has(fw as any),
    );

    if (missingCertificates.length > 0) {
      const names = missingCertificates.map((fw) => fw.replace(/_/g, ' ').toUpperCase()).join(', ');
      throw new Error(
        `Cannot mark ${names} as compliant without uploading a certificate first. ` +
        `Please upload the relevant certification document before setting the status to compliant.`,
      );
    }
  }

  await db.trust.update({
    where: {
      organizationId: orgId,
    },
    data: {
      soc2: soc2type2 ?? trustPortal.soc2,
      soc2type1: soc2type1 ?? trustPortal.soc2type1,
      soc2type2: soc2type2 ?? trustPortal.soc2type2,
      iso27001: iso27001 ?? trustPortal.iso27001,
      iso42001: iso42001 ?? trustPortal.iso42001,
      gdpr: gdpr ?? trustPortal.gdpr,
      hipaa: hipaa ?? trustPortal.hipaa,
      pci_dss: pcidss ?? trustPortal.pci_dss,
      nen7510: nen7510 ?? trustPortal.nen7510,
      soc2_status: soc2type2Status ?? trustPortal.soc2_status,
      soc2type1_status: soc2type1Status ?? trustPortal.soc2type1_status,
      soc2type2_status: soc2type2Status ?? trustPortal.soc2type2_status,
      iso27001_status: iso27001Status ?? trustPortal.iso27001_status,
      iso42001_status: iso42001Status ?? trustPortal.iso42001_status,
      gdpr_status: gdprStatus ?? trustPortal.gdpr_status,
      hipaa_status: hipaaStatus ?? trustPortal.hipaa_status,
      pci_dss_status: pcidssStatus ?? trustPortal.pci_dss_status,
      nen7510_status: nen7510Status ?? trustPortal.nen7510_status,
      iso9001: iso9001 ?? trustPortal.iso9001,
      iso9001_status: iso9001Status ?? trustPortal.iso9001_status,
      dora: dora ?? trustPortal.dora,
      dora_status: doraStatus ?? trustPortal.dora_status,
      nis2: nis2 ?? trustPortal.nis2,
      nis2_status: nis2Status ?? trustPortal.nis2_status,
      nistcsf: nistcsf ?? trustPortal.nistcsf,
      nistcsf_status: nistcsfStatus ?? trustPortal.nistcsf_status,
      euaiact: euaiact ?? trustPortal.euaiact,
      euaiact_status: euaiactStatus ?? trustPortal.euaiact_status,
      cra: cra ?? trustPortal.cra,
      cra_status: craStatus ?? trustPortal.cra_status,
      bafinmarisk: bafinmarisk ?? trustPortal.bafinmarisk,
      bafinmarisk_status: bafinmariskStatus ?? trustPortal.bafinmarisk_status,
      csrd: csrd ?? trustPortal.csrd,
      csrd_status: csrdStatus ?? trustPortal.csrd_status,
    },
  });

  revalidatePath(`/${orgId}/trust`);
  revalidatePath(`/${orgId}/trust/portal-settings`);
  revalidateTag(`organization_${orgId}`, 'max');
}
