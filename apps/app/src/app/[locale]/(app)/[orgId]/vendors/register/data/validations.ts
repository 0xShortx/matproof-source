import { VendorCriticality } from '@db';
import {
  createSearchParamsCache,
  parseAsInteger,
  parseAsString,
  parseAsStringEnum,
} from 'nuqs/server';

export const registerSearchParamsCache = createSearchParamsCache({
  page: parseAsInteger.withDefault(1),
  perPage: parseAsInteger.withDefault(50),
  name: parseAsString.withDefault(''),
  criticality: parseAsStringEnum<VendorCriticality>(Object.values(VendorCriticality)),
});

export type GetRegisterSchema = Awaited<ReturnType<typeof registerSearchParamsCache.parse>>;
