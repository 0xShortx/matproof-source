'use client';

import { useState } from 'react';
import { apiClient } from '@/lib/api-client';

export function useLinkControlsToRequirement(
  frameworkInstanceId: string,
  requirementKey: string,
) {
  const [isLinking, setIsLinking] = useState(false);

  async function link(controlIds: string[]) {
    setIsLinking(true);
    try {
      const res = await apiClient.post<{ data: { count: number } }>(
        `/v1/frameworks/${frameworkInstanceId}/requirements/${requirementKey}/controls/link`,
        { controlIds },
      );
      if (res.error) throw new Error(res.error);
      return res.data?.data;
    } finally {
      setIsLinking(false);
    }
  }

  return { link, isLinking };
}
