'use client';

import { api } from '@/lib/api-client';
import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import { Card } from '@matproof/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@matproof/ui/dialog';
import { Input } from '@matproof/ui/input';
import { Label } from '@matproof/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@matproof/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@matproof/ui/table';
import { Eye, EyeOff, Loader2, Mail, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import useSWR from 'swr';

/** Mirrors DEMO_ACCESS_ROLES in the API — owner/admin are not grantable on demo. */
const DEMO_ACCESS_ROLES = [
  { value: 'auditor', label: 'Auditor', hint: 'Read-only across the workspace' },
  { value: 'employee', label: 'Employee', hint: 'Sees tasks, policies and training' },
  { value: 'contractor', label: 'Contractor', hint: 'Limited external collaborator' },
] as const;

type DemoAccessRole = (typeof DEMO_ACCESS_ROLES)[number]['value'];

type DemoUserStatus = 'active' | 'revoked' | 'pending';
type DemoUserType = 'member' | 'invitation';

interface DemoUser {
  type: DemoUserType;
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  status: DemoUserStatus;
  role: string;
  createdAt: string;
}

const statusColors: Record<DemoUserStatus, string> = {
  active: 'bg-green-500',
  revoked: 'bg-red-500',
  pending: 'bg-yellow-500',
};

const statusLabels: Record<DemoUserStatus, string> = {
  active: 'Active',
  revoked: 'Revoked',
  pending: 'Pending',
};

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString();
}

function GrantAccessDialog({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: () => void;
}) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<DemoAccessRole>('auditor');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!email.trim()) {
      setError('Email is required.');
      return;
    }

    setIsSaving(true);
    setError(null);

    const response = await api.post('/v1/admin/demo-access', {
      email: email.trim().toLowerCase(),
      role,
    });

    if (response.error) {
      setError(response.error);
      setIsSaving(false);
      return;
    }

    setIsSaving(false);
    onSave();
    onClose();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Grant Demo Access</DialogTitle>
          <DialogDescription>
            Send an invitation to access the Demo Finanz GmbH demo organization.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="text-sm text-red-500 p-2 bg-red-500/10 rounded">{error}</div>
        )}

        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="email">Email Address</Label>
            <Input
              id="email"
              type="email"
              placeholder="prospect@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSave()}
              autoFocus
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="role">Role</Label>
            <Select value={role} onValueChange={(value) => setRole(value as DemoAccessRole)}>
              <SelectTrigger id="role">
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent>
                {DEMO_ACCESS_ROLES.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label} — {r.hint}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
            <Mail className="h-4 w-4 mr-2" />
            Send Invite
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function AdminDemoAccessPage() {
  const [showGrantDialog, setShowGrantDialog] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const {
    data: users,
    error,
    isLoading,
    mutate,
  } = useSWR<DemoUser[]>('admin-demo-access', async () => {
    const response = await api.get<DemoUser[]>('/v1/admin/demo-access');
    if (response.error) throw new Error(response.error);
    return response.data || [];
  });

  const handleRevoke = async (user: DemoUser) => {
    setActionLoading(user.id);
    const response = await api.patch(`/v1/admin/demo-access/members/${user.id}/revoke`);
    if (!response.error) mutate();
    setActionLoading(null);
  };

  const handleRestore = async (user: DemoUser) => {
    setActionLoading(user.id);
    const response = await api.patch(`/v1/admin/demo-access/members/${user.id}/restore`);
    if (!response.error) mutate();
    setActionLoading(null);
  };

  const handleDelete = async (user: DemoUser) => {
    if (!confirm(`Remove ${user.email} from demo access? This cannot be undone.`)) return;

    setActionLoading(user.id);
    const endpoint =
      user.type === 'member'
        ? `/v1/admin/demo-access/members/${user.id}`
        : `/v1/admin/demo-access/invitations/${user.id}`;

    const response = await api.delete(endpoint);
    if (!response.error) mutate();
    setActionLoading(null);
  };

  const activeCount = users?.filter((u) => u.status === 'active').length || 0;
  const pendingCount = users?.filter((u) => u.status === 'pending').length || 0;

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-2xl font-bold">Demo Access</h2>
          <p className="text-muted-foreground mt-1">
            Manage who can access the Demo Finanz GmbH demo organization.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => mutate()} disabled={isLoading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button onClick={() => setShowGrantDialog(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Grant Access
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="flex gap-4 text-sm text-muted-foreground">
        <span>
          <span className="font-medium text-foreground text-green-600">{activeCount}</span> active
        </span>
        <span>
          <span className="font-medium text-foreground text-yellow-600">{pendingCount}</span>{' '}
          pending
        </span>
        <span>
          <span className="font-medium text-foreground">{users?.length || 0}</span> total
        </span>
      </div>

      {error && (
        <div className="p-4 bg-red-500/10 text-red-500 rounded-lg">
          Failed to load demo access users: {error.message}
        </div>
      )}

      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      )}

      {!isLoading && (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="w-[120px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users?.map((user) => {
                const isLoading = actionLoading === user.id;
                return (
                  <TableRow key={`${user.type}-${user.id}`}>
                    <TableCell className="font-medium">{user.email}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {user.name || <span className="italic text-xs">—</span>}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="secondary"
                        className={`${statusColors[user.status]} text-white`}
                      >
                        {statusLabels[user.status]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm capitalize">
                      {user.role}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {formatDate(user.createdAt)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        {user.type === 'member' && user.status === 'active' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRevoke(user)}
                            disabled={isLoading}
                            title="Revoke access"
                          >
                            {isLoading ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <EyeOff className="h-4 w-4" />
                            )}
                          </Button>
                        )}
                        {user.type === 'member' && user.status === 'revoked' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRestore(user)}
                            disabled={isLoading}
                            title="Restore access"
                          >
                            {isLoading ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(user)}
                          disabled={isLoading}
                          title={user.type === 'invitation' ? 'Cancel invitation' : 'Remove user'}
                          className="text-red-500 hover:text-red-600"
                        >
                          {isLoading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
              {!users?.length && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                    No demo access granted yet. Click "Grant Access" to invite someone.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>
      )}

      {showGrantDialog && (
        <GrantAccessDialog
          onClose={() => setShowGrantDialog(false)}
          onSave={() => mutate()}
        />
      )}
    </div>
  );
}
