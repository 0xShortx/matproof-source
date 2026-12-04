'use client';

import { useState } from 'react';
import { apiClient } from '@/lib/api-client';

export function useUnlinkControlFromRequirement(
  frameworkInstanceId: string,
  requirementKey: string,
) {
  const [isUnlinking, setIsUnlinking] = useState(false);

  async function unlink(controlId: string) {
    setIsUnlinking(true);
    try {
      const res = await apiClient.delete<{ data: { unlinked: boolean } }>(
        `/v1/frameworks/${frameworkInstanceId}/requirements/${requirementKey}/controls/${controlId}`,
      );
      if (res.error) throw new Error(res.error);
      return res.data?.data;
    } finally {
      setIsUnlinking(false);
    }
  }

  return { unlink, isUnlinking };
}
