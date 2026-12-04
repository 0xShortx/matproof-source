import type { Vendor } from '@db';
import { db } from '@db/server';
import { cache } from 'react';
import type { GetRegisterSchema } from './validations';

export type RegisterVendor = Pick<
  Vendor,
  | 'id'
  | 'name'
  | 'criticality'
  | 'providerCountry'
  | 'leiCode'
  | 'servicesProvided'
  | 'contractStartDate'
  | 'contractEndDate'
  | 'dataProcessingCountry'
  | 'hasSubOutsourcing'
  | 'exitStrategyStatus'
  | 'hasAuditRights'
>;

export type GetRegisterVendorsResult = {
  data: RegisterVendor[];
  pageCount: number;
};

export const getRegisterVendors = cache(
  async (orgId: string, searchParams: GetRegisterSchema): Promise<GetRegisterVendorsResult> => {
    const { page, perPage, name, criticality } = searchParams;

    const whereClause: any = {
      organizationId: orgId,
      ...(criticality && { criticality }),
      ...(name && { name: { contains: name, mode: 'insensitive' } }),
    };

    const totalCount = await db.vendor.count({ where: whereClause });

    const vendors = await db.vendor.findMany({
      where: whereClause,
      select: {
        id: true,
        name: true,
        criticality: true,
        providerCountry: true,
        leiCode: true,
        servicesProvided: true,
        contractStartDate: true,
        contractEndDate: true,
        dataProcessingCountry: true,
        hasSubOutsourcing: true,
        exitStrategyStatus: true,
        hasAuditRights: true,
      },
      skip: (page - 1) * perPage,
      take: perPage,
      orderBy: { name: 'asc' },
    });

    return {
      data: vendors,
      pageCount: Math.ceil(totalCount / perPage),
    };
  },
);

export const getAllRegisterVendors = cache(async (orgId: string): Promise<RegisterVendor[]> => {
  return db.vendor.findMany({
    where: { organizationId: orgId },
    select: {
      id: true,
      name: true,
      criticality: true,
      providerCountry: true,
      leiCode: true,
      servicesProvided: true,
      contractStartDate: true,
      contractEndDate: true,
      dataProcessingCountry: true,
      hasSubOutsourcing: true,
      exitStrategyStatus: true,
      hasAuditRights: true,
    },
    orderBy: { name: 'asc' },
  });
});
