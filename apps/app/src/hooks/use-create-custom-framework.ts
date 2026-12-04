'use client';

import { useState } from 'react';
import { apiClient } from '@/lib/api-client';

export interface CreateCustomFrameworkInput {
  name: string;
  description: string;
  version?: string;
}

export interface CreateCustomFrameworkResult {
  id: string;
  framework: { id: string; name: string };
}

export function useCreateCustomFramework() {
  const [isCreating, setIsCreating] = useState(false);

  async function create(
    input: CreateCustomFrameworkInput,
  ): Promise<CreateCustomFrameworkResult> {
    setIsCreating(true);
    try {
      const res = await apiClient.post<{ data: CreateCustomFrameworkResult }>(
        '/v1/frameworks/custom',
        input,
      );
      if (res.error) throw new Error(res.error);
      if (!res.data?.data) throw new Error('No framework returned');
      return res.data.data;
    } finally {
      setIsCreating(false);
    }
  }

  return { create, isCreating };
}
