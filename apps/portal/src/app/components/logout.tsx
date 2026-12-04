'use client';

import { authClient } from '@/app/lib/auth-client';
import { DropdownMenuItem } from '@matproof/ui/dropdown-menu';
import { useRouter } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

export function Logout() {
  const t = useTranslations('common');
  const [isLoading, setLoading] = useState(false);
  const router = useRouter();

  const handleLogout = async () => {
    setLoading(true);
    await authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          router.push('/auth'); // Redirect to /auth instead of /login
        },
      },
    });
    setLoading(false);
  };

  return (
    <DropdownMenuItem onClick={handleLogout}>
      {isLoading ? t('loading') : t('signOut')}
    </DropdownMenuItem>
  );
}
