'use client';

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@matproof/ui/command';
import type { Role } from '@db'; // Assuming Role is from prisma
import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { cn } from '@matproof/ui/cn';

interface MultiRoleComboboxContentProps {
  searchTerm: string;
  setSearchTerm: (value: string) => void;
  filteredRoles: Array<{ value: Role }>; // Role objects, labels derived via t()
  handleSelect: (roleValue: Role) => void;
  lockedRoles: Role[];
  selectedRoles: Role[];
  onCloseDialog: () => void;
}

export function MultiRoleComboboxContent({
  searchTerm,
  setSearchTerm,
  filteredRoles,
  handleSelect,
  lockedRoles,
  selectedRoles,
  onCloseDialog,
}: MultiRoleComboboxContentProps) {
  const t = useTranslations('people');
  const tc = useTranslations('common');

  const getRoleDisplayLabel = (roleValue: Role) => {
    switch (roleValue) {
      case 'owner':
        return t('roleOwner');
      case 'admin':
        return t('roleAdmin');
      case 'auditor':
        return t('roleAuditor');
      case 'employee':
        return t('roleEmployee');
      case 'contractor':
        return t('roleContractor');
      default:
        return roleValue;
    }
  };

  const getRoleDescription = (roleValue: Role) => {
    switch (roleValue) {
      case 'owner':
        return t('roleOwnerDescription');
      case 'admin':
        return t('roleAdminDescription');
      case 'auditor':
        return t('roleAuditorDescription');
      case 'employee':
        return t('roleEmployeeDescription');
      case 'contractor':
        return t('roleContractorDescription');
      default:
        return '';
    }
  };

  return (
    <Command>
      <CommandInput placeholder={tc('search')} value={searchTerm} onValueChange={setSearchTerm} />
      <CommandList>
        <CommandEmpty>{t('noResultsFound')}</CommandEmpty>
        <CommandGroup>
          {filteredRoles.map((role) => (
            <CommandItem
              key={role.value}
              value={getRoleDisplayLabel(role.value)} // Use translated label for search/value
              onPointerDown={(e) => e.preventDefault()}
              onClick={(e) => e.stopPropagation()}
              onSelect={() => {
                handleSelect(role.value);
                onCloseDialog();
              }}
              disabled={
                role.value === 'owner' || // Always disable the owner role
                (lockedRoles.includes(role.value) && selectedRoles.includes(role.value)) // Disable any locked roles
              }
              className={cn(
                'flex cursor-pointer flex-col items-start py-2',
                lockedRoles.includes(role.value) &&
                  selectedRoles.includes(role.value) &&
                  'bg-muted/50 text-muted-foreground',
              )}
            >
              <div className="flex w-full items-center">
                <Check
                  className={cn(
                    'mr-2 h-4 w-4 shrink-0',
                    selectedRoles.includes(role.value) ? 'opacity-100' : 'opacity-0',
                  )}
                />
                <span className="flex-grow">{getRoleDisplayLabel(role.value)}</span>
                {lockedRoles.includes(role.value) && selectedRoles.includes(role.value) && (
                  <span className="text-muted-foreground ml-auto shrink-0 pl-2 text-xs">
                    ({t('locked')})
                  </span>
                )}
              </div>
              <div className="text-muted-foreground mt-1 ml-6 text-xs">
                {getRoleDescription(role.value)}
              </div>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}
