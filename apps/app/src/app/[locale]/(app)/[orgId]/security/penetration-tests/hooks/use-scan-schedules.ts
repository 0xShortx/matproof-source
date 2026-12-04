'use client';

import { api } from '@/lib/api-client';
import type {
  CreateScheduleRequest,
  ScanSchedule,
  UpdateScheduleRequest,
} from '@/lib/security/penetration-tests-client';
import { useCallback, useState } from 'react';
import { useSWRConfig } from 'swr';
import useSWR from 'swr';

// The Sentinel schedules endpoints are proxied 1:1 through matproof-api
// (see PentestEngineClient.{list,create,get,update,delete}Schedule).
const schedulesEndpoint = '/v1/security-penetration-tests/schedules';
const scheduleEndpoint = (id: string): string =>
  `/v1/security-penetration-tests/schedules/${encodeURIComponent(id)}`;

type SchedulesKey = readonly [endpoint: string, organizationId: string];

const schedulesKey = (organizationId: string): SchedulesKey =>
  [schedulesEndpoint, organizationId] as const;

async function fetchSchedules([endpoint, organizationId]: SchedulesKey): Promise<ScanSchedule[]> {
  const response = await api.get<{ schedules: ScanSchedule[] } | ScanSchedule[]>(
    endpoint,
    organizationId,
  );
  if (response.status < 200 || response.status >= 300) {
    throw new Error(response.error ?? `Request failed with status ${response.status}`);
  }
  const data = response.data;
  if (Array.isArray(data)) return data;
  return data?.schedules ?? [];
}

export function useScanSchedules(organizationId: string): {
  schedules: ScanSchedule[];
  isLoading: boolean;
  error: Error | undefined;
  mutate: () => Promise<ScanSchedule[] | undefined>;
} {
  const shouldFetch = Boolean(organizationId);
  const { data, error, mutate } = useSWR<ScanSchedule[]>(
    shouldFetch ? schedulesKey(organizationId) : null,
    fetchSchedules,
    { revalidateOnFocus: true, refreshInterval: 30_000 },
  );

  return {
    schedules: data ?? [],
    isLoading: shouldFetch && data === undefined && !error,
    error: error as Error | undefined,
    mutate,
  };
}

export function useCreateSchedule(organizationId: string) {
  const { mutate } = useSWRConfig();
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createSchedule = useCallback(
    async (payload: CreateScheduleRequest): Promise<ScanSchedule> => {
      setIsCreating(true);
      setError(null);
      try {
        const response = await api.post<ScanSchedule>(
          schedulesEndpoint,
          payload,
          organizationId,
        );
        if (response.status < 200 || response.status >= 300 || !response.data) {
          throw new Error(response.error ?? `Request failed with status ${response.status}`);
        }
        await mutate(schedulesKey(organizationId));
        return response.data;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to create schedule';
        setError(msg);
        throw new Error(msg);
      } finally {
        setIsCreating(false);
      }
    },
    [organizationId, mutate],
  );

  return { createSchedule, isCreating, error, resetError: () => setError(null) };
}

export function useUpdateSchedule(organizationId: string) {
  const { mutate } = useSWRConfig();

  const updateSchedule = useCallback(
    async (id: string, patch: UpdateScheduleRequest): Promise<ScanSchedule> => {
      const response = await api.patch<ScanSchedule>(scheduleEndpoint(id), patch, organizationId);
      if (response.status < 200 || response.status >= 300 || !response.data) {
        throw new Error(response.error ?? `Request failed with status ${response.status}`);
      }
      await mutate(schedulesKey(organizationId));
      return response.data;
    },
    [organizationId, mutate],
  );

  return { updateSchedule };
}

export function useDeleteSchedule(organizationId: string) {
  const { mutate } = useSWRConfig();

  const deleteSchedule = useCallback(
    async (id: string): Promise<void> => {
      const response = await api.delete(scheduleEndpoint(id), organizationId);
      if (response.status < 200 || response.status >= 300) {
        throw new Error(response.error ?? `Request failed with status ${response.status}`);
      }
      await mutate(schedulesKey(organizationId));
    },
    [organizationId, mutate],
  );

  return { deleteSchedule };
}
