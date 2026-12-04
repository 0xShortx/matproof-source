'use client';

import { Edit, MoreHorizontal, Trash2 } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { useParams } from 'next/navigation';
import { useState } from 'react';

import { Avatar, AvatarFallback, AvatarImage } from '@matproof/ui/avatar';
import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@matproof/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@matproof/ui/dropdown-menu';
import { Label } from '@matproof/ui/label';
import type { Role } from '@db';

import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { MultiRoleCombobox } from './MultiRoleCombobox';
import { RemoveMemberAlert } from './RemoveMemberAlert';
import type { MemberWithUser } from './TeamMembers';

interface MemberRowProps {
  member: MemberWithUser;
  onRemove: (memberId: string) => void;
  onUpdateRole: (memberId: string, roles: Role[]) => void;
  canEdit: boolean;
  isCurrentUserOwner: boolean;
}

// Helper to get initials
function getInitials(name?: string | null, email?: string | null): string {
  if (name) {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase();
  }
  if (email) {
    return email.substring(0, 2).toUpperCase();
  }
  return '??';
}

export function MemberRow({
  member,
  onRemove,
  onUpdateRole,
  canEdit,
  isCurrentUserOwner,
}: MemberRowProps) {
  const t = useTranslations('people');
  const tc = useTranslations('common');
  const { orgId } = useParams<{ orgId: string }>();

  const [isRemoveAlertOpen, setIsRemoveAlertOpen] = useState(false);
  const [isUpdateRolesOpen, setIsUpdateRolesOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedRoles, setSelectedRoles] = useState<Role[]>(
    Array.isArray(member.role) ? member.role : ([member.role] as Role[]),
  );
  const [isUpdating, setIsUpdating] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);

  const memberName = member.user.name || member.user.email || 'Member';
  const memberEmail = member.user.email || '';
  const memberAvatar = member.user.image;
  const memberId = member.id;
  const currentRoles = (
    Array.isArray(member.role)
      ? member.role
      : typeof member.role === 'string' && member.role.includes(',')
        ? (member.role.split(',') as Role[])
        : [member.role]
  ) as Role[];

  const isOwner = currentRoles.includes('owner');
  const canRemove = !isOwner;
  const isDeactivated = member.deactivated;
  const canViewProfile = !isDeactivated;
  const profileHref = canViewProfile ? `/${orgId}/people/${memberId}` : null;

  const handleEditRolesClick = () => {
    setDropdownOpen(false); // Close dropdown first
    setIsUpdateRolesOpen(true); // Then open dialog
  };

  const handleUpdateRolesClick = async () => {
    let rolesToUpdate = selectedRoles;
    if (isOwner && !rolesToUpdate.includes('owner')) {
      rolesToUpdate = [...rolesToUpdate, 'owner'];
    }

    // Don't update if no roles are selected
    if (rolesToUpdate.length === 0) {
      return;
    }

    setIsUpdating(true);
    await onUpdateRole(memberId, rolesToUpdate);
    setIsUpdating(false);
    setIsUpdateRolesOpen(false); // Close dialog after update
  };

  const handleRemoveClick = async () => {
    if (!canRemove) return;
    setIsRemoveAlertOpen(false);
    setIsRemoving(true);
    try {
      await onRemove(memberId);
    } finally {
      setIsRemoving(false);
    }
  };

  return (
    <>
      <div
        className={`hover:bg-muted/50 flex items-center justify-between p-4 ${isDeactivated ? 'opacity-60' : ''}`}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <Avatar className={`flex-shrink-0 ${isDeactivated ? 'grayscale' : ''}`}>
            <AvatarImage src={memberAvatar || undefined} />
            <AvatarFallback>{getInitials(member.user.name, member.user.email)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1 gap-2">
            <div className="flex items-center flex-wrap gap-1.5">
              {profileHref ? (
                <Link
                  href={profileHref}
                  className={`truncate text-sm font-medium hover:underline ${
                    isDeactivated ? 'line-through text-muted-foreground' : ''
                  }`}
                >
                  {memberName}
                </Link>
              ) : (
                <span
                  className={`truncate text-sm font-medium ${
                    isDeactivated ? 'line-through text-muted-foreground' : ''
                  }`}
                >
                  {memberName}
                </span>
              )}
              {isDeactivated && (
                <Badge
                  variant="outline"
                  className="text-xs text-orange-600 border-orange-300 bg-orange-50"
                >
                  {t('deactivated')}
                </Badge>
              )}
              {profileHref && (
                <Link
                  href={profileHref}
                  className="text-xs text-blue-600 hover:underline flex-shrink-0"
                >
                  ({t('viewProfile')})
                </Link>
              )}
            </div>
            <div className="text-muted-foreground text-sm truncate">{memberEmail}</div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="flex flex-wrap gap-1 max-w-[120px] sm:max-w-none">
            {currentRoles.map((role) => (
              <Badge
                key={role}
                variant="secondary"
                className={`text-xs whitespace-nowrap ${isDeactivated ? 'opacity-50' : ''}`}
              >
                {(() => {
                  switch (role) {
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
                      return '???';
                  }
                })()}
              </Badge>
            ))}
          </div>

          {!isDeactivated && (
            <DropdownMenu open={dropdownOpen} onOpenChange={setDropdownOpen}>
              <DropdownMenuTrigger asChild>
                <Button aria-label="More actions" variant="ghost" size="sm" className="h-8 w-8 p-0" disabled={!canEdit}>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {canEdit && (
                  <DropdownMenuItem onSelect={handleEditRolesClick}>
                    <Edit className="mr-2 h-4 w-4" />
                    <span>{t('editRoles')}</span>
                  </DropdownMenuItem>
                )}
                {canRemove && (
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive focus:bg-destructive/10"
                    onSelect={() => {
                      setDropdownOpen(false);
                      setIsRemoveAlertOpen(true);
                    }}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    <span>{t('removeMember')}</span>
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      <RemoveMemberAlert
        open={isRemoveAlertOpen}
        onOpenChange={setIsRemoveAlertOpen}
        memberName={memberName}
        onRemove={handleRemoveClick}
        isRemoving={isRemoving}
      />
      {/* Edit Roles Dialog - moved outside DropdownMenu to avoid overlay conflicts */}
      <Dialog open={isUpdateRolesOpen} onOpenChange={setIsUpdateRolesOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('editMemberRoles')}</DialogTitle>
            <DialogDescription>
              {t('changeRolesFor', { name: memberName })}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor={`role-${memberId}`}>{t('roles')}</Label>
              <MultiRoleCombobox
                selectedRoles={selectedRoles}
                onSelectedRolesChange={setSelectedRoles}
                placeholder={t('selectARole')}
                lockedRoles={isOwner ? ['owner'] : []}
              />
              {isOwner && (
                <p className="text-muted-foreground mt-1 text-xs">
                  {t('ownerRoleCannotBeRemovedHint')}
                </p>
              )}
              <p className="text-muted-foreground mt-1 text-xs">
                {t('membersNeedOneRole')}
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsUpdateRolesOpen(false)}>
              {tc('cancel')}
            </Button>
            <Button
              onClick={handleUpdateRolesClick}
              disabled={isUpdating || selectedRoles.length === 0}
            >
              {t('update')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
