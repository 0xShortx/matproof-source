'use client';

import { useState } from 'react';
import { apiClient } from '@/lib/api-client';

export interface UpdateCustomRequirementInput {
  name?: string;
  identifier?: string;
  description?: string;
}

export function useUpdateCustomRequirement(
  frameworkInstanceId: string,
  requirementKey: string,
) {
  const [isUpdating, setIsUpdating] = useState(false);

  async function update(input: UpdateCustomRequirementInput) {
    setIsUpdating(true);
    try {
      const res = await apiClient.patch<{ data: { id: string } }>(
        `/v1/frameworks/${frameworkInstanceId}/requirements/${requirementKey}`,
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
