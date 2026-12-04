'use client';

import { useState } from 'react';
import { apiClient } from '@/lib/api-client';

export function useDeleteCustomFramework(frameworkInstanceId: string) {
  const [isDeleting, setIsDeleting] = useState(false);

  async function remove() {
    setIsDeleting(true);
    try {
      const res = await apiClient.delete<{ data: { deleted: boolean } }>(
        `/v1/frameworks/${frameworkInstanceId}`,
      );
      if (res.error) throw new Error(res.error);
      return res.data?.data;
    } finally {
      setIsDeleting(false);
    }
  }

  return { remove, isDeleting };
}
