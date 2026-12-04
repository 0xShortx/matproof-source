'use client';

import { changeOrganizationAction } from '@/actions/change-organization';
import { Button } from '@matproof/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@matproof/ui/dropdown-menu';
import type { Organization } from '@db';
import { Check, ChevronsUpDown, Loader2, Plus } from 'lucide-react';
import { useLocale } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { useRouter } from '@/i18n/navigation';

interface MinimalOrganizationSwitcherProps {
  organizations: Organization[];
  currentOrganization: Organization | null;
}

export function MinimalOrganizationSwitcher({
  organizations,
  currentOrganization,
}: MinimalOrganizationSwitcherProps) {
  const router = useRouter();
  const locale = useLocale();
  const { execute, status } = useAction(changeOrganizationAction, {
    onSuccess: (result) => {
      const orgId = result.data?.data?.id;
      if (orgId) {
        // Full page reload to ensure data is fresh
        window.location.href = `/${locale}/${orgId}/`;
      }
    },
  });

  const handleOrgChange = (org: Organization) => {
    if (org.id !== currentOrganization?.id) {
      execute({ organizationId: org.id });
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="h-auto p-1 text-sm font-medium"
          disabled={status === 'executing'}
        >
          {currentOrganization?.name || 'Select Organization'}
          {status === 'executing' ? (
            <Loader2 className="ml-2 h-4 w-4 animate-spin" />
          ) : (
            <ChevronsUpDown className="ml-2 h-4 w-4 opacity-50" />
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {organizations.map((org) => (
          <DropdownMenuItem key={org.id} onClick={() => handleOrgChange(org)}>
            <div className="flex items-center">
              {org.id === currentOrganization?.id && <Check className="mr-2 h-4 w-4" />}
              {org.name}
            </div>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => router.push('/setup?intent=create-additional')}>
          <div className="flex items-center">
            <Plus className="mr-2 h-4 w-4" />
            Create Organization
          </div>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
