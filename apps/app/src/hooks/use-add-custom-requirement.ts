'use client';

import { useState } from 'react';
import { apiClient } from '@/lib/api-client';

export interface AddCustomRequirementInput {
  name: string;
  identifier: string;
  description: string;
}

export function useAddCustomRequirement(frameworkInstanceId: string) {
  const [isAdding, setIsAdding] = useState(false);

  async function add(input: AddCustomRequirementInput) {
    setIsAdding(true);
    try {
      const res = await apiClient.post<{ data: { id: string } }>(
        `/v1/frameworks/${frameworkInstanceId}/requirements`,
        input,
      );
      if (res.error) throw new Error(res.error);
      if (!res.data?.data) throw new Error('No requirement returned');
      return res.data.data;
    } finally {
      setIsAdding(false);
    }
  }

  return { add, isAdding };
}
