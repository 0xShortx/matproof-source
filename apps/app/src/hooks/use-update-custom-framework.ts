'use client';

import { useState } from 'react';
import { apiClient } from '@/lib/api-client';

export interface UpdateCustomFrameworkInput {
  name?: string;
  description?: string;
  version?: string;
}

export function useUpdateCustomFramework(frameworkInstanceId: string) {
  const [isUpdating, setIsUpdating] = useState(false);

  async function update(input: UpdateCustomFrameworkInput) {
    setIsUpdating(true);
    try {
      const res = await apiClient.patch<{ data: { id: string } }>(
        `/v1/frameworks/${frameworkInstanceId}`,
        input,
      );
      if (res.error) throw new Error(res.error);
      return res.data?.data;
    } finally {
      setIsUpdating(false);
    }
  }

  return { update, isUpdating };
}
