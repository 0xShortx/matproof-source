'use client';

import { api } from '@/lib/api-client';
import { ModulesDialog } from './ModulesDialog';
import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import { Card, CardContent } from '@matproof/ui/card';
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
import { Switch } from '@matproof/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@matproof/ui/table';
import { Textarea } from '@matproof/ui/textarea';
import {
  Building2,
  DollarSign,
  Loader2,
  Boxes,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import useSWR from 'swr';

type CustomerPlan = 'free' | 'starter' | 'professional' | 'enterprise';

interface Customer {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  createdAt: string;
  hasAccess: boolean;
  plan: CustomerPlan;
  trialEndsAt: string | null;
  onboardingCompleted: boolean;
  monthlyPriceCents: number | null;
  billingEmail: string | null;
  contractStart: string | null;
  contractEnd: string | null;
  adminNotes: string | null;
  memberCount: number;
  cardCollected: boolean;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  products: {
    compliance: boolean;
    pentest: boolean;
    pentestStatus: string | null;
    pentestPeriodEnd: string | null;
  };
  founder: {
    email: string | null;
    signupSource: string | null;
    signupProduct: string | null;
  } | null;
}

interface CustomerStats {
  total: number;
  active: number;
  inactive: number;
  mrrCents: number;
  planBreakdown: {
    starter: number;
    professional: number;
    enterprise: number;
  };
  productBreakdown?: {
    compliance: number;
    pentest: number;
  };
}

const planColors: Record<CustomerPlan, string> = {
  free: 'bg-gray-400',
  starter: 'bg-slate-500',
  professional: 'bg-blue-500',
  enterprise: 'bg-purple-500',
};

const planLabels: Record<CustomerPlan, string> = {
  free: 'Free',
  starter: 'Starter',
  professional: 'Professional',
  enterprise: 'Enterprise',
};

function formatCurrency(cents: number | null): string {
  if (cents === null || cents === 0) return '-';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'EUR',
  }).format(cents / 100);
}

function formatDate(dateString: string | null): string {
  if (!dateString) return '-';
  return new Date(dateString).toLocaleDateString();
}

function getTrialStatus(customer: Customer): { label: string; color: string } {
  if (!customer.trialEndsAt) return { label: 'No trial', color: 'bg-gray-400' };
  const now = new Date();
  const trialEnd = new Date(customer.trialEndsAt);
  const daysLeft = Math.ceil((trialEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (daysLeft <= 0) return { label: 'Expired', color: 'bg-red-500' };
  if (daysLeft <= 3) return { label: `${daysLeft}d left`, color: 'bg-amber-500' };
  return { label: `${daysLeft}d left`, color: 'bg-green-500' };
}

function EditCustomerDialog({
  customer,
  onClose,
  onSave,
}: {
  customer: Customer;
  onClose: () => void;
  onSave: () => void;
}) {
  const [plan, setPlan] = useState<CustomerPlan>(customer.plan);
  const [monthlyPrice, setMonthlyPrice] = useState(
    customer.monthlyPriceCents ? (customer.monthlyPriceCents / 100).toString() : ''
  );
  const [billingEmail, setBillingEmail] = useState(customer.billingEmail || '');
  const [adminNotes, setAdminNotes] = useState(customer.adminNotes || '');
  // <input type="date"> wants YYYY-MM-DD, the API speaks ISO.
  const [trialEndsAt, setTrialEndsAt] = useState(
    customer.trialEndsAt ? customer.trialEndsAt.slice(0, 10) : ''
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stripeNote, setStripeNote] = useState<{ ok: boolean; message: string } | null>(null);

  const originalTrial = customer.trialEndsAt ? customer.trialEndsAt.slice(0, 10) : '';

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    setStripeNote(null);

    const priceValue = monthlyPrice ? Math.round(parseFloat(monthlyPrice) * 100) : null;

    const response = await api.patch(`/v1/admin/customers/${customer.id}`, {
      plan,
      monthlyPriceCents: priceValue,
      billingEmail: billingEmail || null,
      adminNotes: adminNotes || null,
      // Only send the field when it actually changed, so an unrelated edit
      // never triggers a Stripe write.
      ...(trialEndsAt !== originalTrial && {
        // End of the chosen day, matching how the app reads an expired trial.
        trialEndsAt: trialEndsAt ? new Date(`${trialEndsAt}T23:59:59Z`).toISOString() : null,
      }),
    });

    if (response.error) {
      setError(response.error);
      setIsSaving(false);
      return;
    }

    // The database write succeeded. If Stripe refused the same change, keep the
    // dialog open and say so, otherwise the admin walks away believing the
    // customer will not be invoiced.
    const sync = (response.data as { stripeTrialSync?: { ok: boolean; message: string } } | null)
      ?.stripeTrialSync;
    if (sync && !sync.ok) {
      setStripeNote(sync);
      setIsSaving(false);
      onSave();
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
          <DialogTitle>Edit Customer: {customer.name}</DialogTitle>
          <DialogDescription>Update customer plan and billing details.</DialogDescription>
        </DialogHeader>

        {error && (
          <div className="text-sm text-red-500 p-2 bg-red-500/10 rounded">{error}</div>
        )}

        {stripeNote && !stripeNote.ok && (
          <div className="text-sm text-amber-600 p-2 bg-amber-500/10 rounded">
            Saved in the database, but Stripe was not changed: {stripeNote.message}
          </div>
        )}

        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="plan">Plan</Label>
            <Select value={plan} onValueChange={(value) => setPlan(value as CustomerPlan)}>
              <SelectTrigger>
                <SelectValue placeholder="Select plan" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="free">Free</SelectItem>
                <SelectItem value="starter">Starter</SelectItem>
                <SelectItem value="professional">Professional</SelectItem>
                <SelectItem value="enterprise">Enterprise</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="price">Custom monthly price (EUR)</Label>
            <Input
              id="price"
              type="number"
              step="0.01"
              min="1"
              placeholder="List price (€290 / €690)"
              value={monthlyPrice}
              onChange={(e) => setMonthlyPrice(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Charged on this org&apos;s next self-serve checkout (yearly = 10×). Leave empty for the
              list price. Does not change an existing subscription.
            </p>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="billingEmail">Billing Email</Label>
            <Input
              id="billingEmail"
              type="email"
              placeholder="billing@company.com"
              value={billingEmail}
              onChange={(e) => setBillingEmail(e.target.value)}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="trialEndsAt">Trial Ends</Label>
            <Input
              id="trialEndsAt"
              type="date"
              value={trialEndsAt}
              onChange={(e) => setTrialEndsAt(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Leave empty for no trial. When the customer has a Stripe subscription that is
              still trialing, its trial_end is moved to the same date.
            </p>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="notes">Admin Notes</Label>
            <Textarea
              id="notes"
              placeholder="Internal notes about this customer..."
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AddClientDialog({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: () => void;
}) {
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [plan, setPlan] = useState<CustomerPlan>('starter');
  const [monthlyPrice, setMonthlyPrice] = useState('');
  const [billingEmail, setBillingEmail] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  // Default to a real trial. An invite with no expiry is free-forever access,
  // which is almost never what "let them try it" means.
  const [trialDays, setTrialDays] = useState('14');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!companyName.trim() || !email.trim()) {
      setError('Company name and email are required.');
      return;
    }

    setIsSaving(true);
    setError(null);

    const priceValue = monthlyPrice ? Math.round(parseFloat(monthlyPrice) * 100) : undefined;

    const response = await api.post('/v1/admin/customers/invite', {
      companyName: companyName.trim(),
      email: email.trim().toLowerCase(),
      plan,
      monthlyPriceCents: priceValue,
      billingEmail: billingEmail.trim() || undefined,
      adminNotes: adminNotes.trim() || undefined,
      trialDays: trialDays ? Number(trialDays) : undefined,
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
          <DialogTitle>Add New Client</DialogTitle>
          <DialogDescription>
            Create a new organization and send an invitation email to the client.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="text-sm text-red-500 p-2 bg-red-500/10 rounded">{error}</div>
        )}

        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="companyName">Company Name *</Label>
            <Input
              id="companyName"
              placeholder="Acme GmbH"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="contactEmail">Contact Email *</Label>
            <Input
              id="contactEmail"
              type="email"
              placeholder="contact@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="addPlan">Plan</Label>
            <Select value={plan} onValueChange={(value) => setPlan(value as CustomerPlan)}>
              <SelectTrigger>
                <SelectValue placeholder="Select plan" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="free">Free</SelectItem>
                <SelectItem value="starter">Starter</SelectItem>
                <SelectItem value="professional">Professional</SelectItem>
                <SelectItem value="enterprise">Enterprise</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="addPrice">Custom monthly price (EUR)</Label>
            <Input
              id="addPrice"
              type="number"
              step="0.01"
              min="1"
              placeholder="List price (€290 / €690)"
              value={monthlyPrice}
              onChange={(e) => setMonthlyPrice(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Charged on this org&apos;s next self-serve checkout (yearly = 10×). Leave empty for the
              list price. Does not change an existing subscription.
            </p>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="addBillingEmail">Billing Email</Label>
            <Input
              id="addBillingEmail"
              type="email"
              placeholder="billing@company.com (defaults to contact email)"
              value={billingEmail}
              onChange={(e) => setBillingEmail(e.target.value)}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="addTrialDays">Trial length (days)</Label>
            <Input
              id="addTrialDays"
              type="number"
              min={1}
              max={365}
              value={trialDays}
              onChange={(e) => setTrialDays(e.target.value)}
              placeholder="14"
            />
            <p className="text-xs text-muted-foreground">
              Leave empty for a customer with no expiry. With a value, access ends
              on that date unless they add a card.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="addNotes">Notes</Label>
            <Textarea
              id="addNotes"
              placeholder="Internal notes about this client..."
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
            Create & Send Invite
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function AdminCustomersPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [modulesCustomer, setModulesCustomer] = useState<Customer | null>(null);
  const [showAddClient, setShowAddClient] = useState(false);

  const {
    data: customers,
    error: customersError,
    isLoading: customersLoading,
    mutate: mutateCustomers,
  } = useSWR<Customer[]>('admin-customers', async () => {
    const response = await api.get<Customer[]>('/v1/admin/customers');
    if (response.error) throw new Error(response.error);
    return response.data || [];
  });

  const {
    data: stats,
    error: statsError,
    isLoading: statsLoading,
    mutate: mutateStats,
  } = useSWR<CustomerStats>('admin-customers-stats', async (): Promise<CustomerStats> => {
    const response = await api.get<CustomerStats>('/v1/admin/customers/stats');
    if (response.error) throw new Error(response.error);
    if (!response.data) throw new Error('No stats data returned');
    return response.data;
  });

  const handleRefresh = () => {
    mutateCustomers();
    mutateStats();
  };

  const handleToggleAccess = async (customer: Customer) => {
    const newAccess = !customer.hasAccess;

    const response = await api.patch(`/v1/admin/customers/${customer.id}/access`, {
      hasAccess: newAccess,
    });

    if (!response.error) {
      mutateCustomers();
      mutateStats();
    }
  };

  const filteredCustomers = customers?.filter((c) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      c.name.toLowerCase().includes(query) ||
      c.slug.toLowerCase().includes(query) ||
      c.billingEmail?.toLowerCase().includes(query)
    );
  });

  const isLoading = customersLoading || statsLoading;
  const error = customersError || statsError;

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-2xl font-bold">Customer Management</h2>
          <p className="text-muted-foreground mt-1">
            Manage customer plans, pricing, and access for all organizations.
          </p>
        </div>
        <Button onClick={() => setShowAddClient(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Add Client
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Total Customers</span>
            </div>
            <div className="text-2xl font-bold mt-1">{stats?.total || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Active</span>
            </div>
            <div className="text-2xl font-bold mt-1 text-green-600">{stats?.active || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">MRR</span>
            </div>
            <div className="text-2xl font-bold mt-1">{formatCurrency(stats?.mrrCents || 0)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-sm text-muted-foreground mb-2">Plan Breakdown</div>
            <div className="flex gap-2 text-xs">
              <Badge variant="secondary" className="bg-slate-500/20">
                S: {stats?.planBreakdown?.starter || 0}
              </Badge>
              <Badge variant="secondary" className="bg-blue-500/20">
                P: {stats?.planBreakdown?.professional || 0}
              </Badge>
              <Badge variant="secondary" className="bg-purple-500/20">
                E: {stats?.planBreakdown?.enterprise || 0}
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      {stats?.productBreakdown && (
        <div className="grid grid-cols-2 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="text-sm text-muted-foreground">Compliance customers</div>
              <div className="text-2xl font-bold mt-1">{stats.productBreakdown.compliance}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-sm text-muted-foreground">Pentest customers</div>
              <div className="text-2xl font-bold mt-1">{stats.productBreakdown.pentest}</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Search and Refresh */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search customers..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button variant="outline" onClick={handleRefresh} disabled={isLoading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {error && (
        <div className="p-4 bg-red-500/10 text-red-500 rounded-lg">
          Failed to load customers: {error.message}
        </div>
      )}

      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      )}

      {!isLoading && customers && (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Organization</TableHead>
                <TableHead>Products</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Trial</TableHead>
                <TableHead>Card</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Members</TableHead>
                <TableHead>Access</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="w-[120px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCustomers?.map((customer) => {
                const trial = getTrialStatus(customer);
                return (
                  <TableRow key={customer.id}>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium">{customer.name}</span>
                        <span className="text-xs text-muted-foreground">{customer.slug}</span>
                        {!customer.onboardingCompleted && (
                          <span className="text-xs text-amber-500">Onboarding incomplete</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <Badge
                          variant="secondary"
                          className={`${
                            customer.products?.compliance
                              ? 'bg-green-500 text-white'
                              : 'bg-gray-300 text-gray-600'
                          } text-xs`}
                          title={customer.products?.compliance ? 'Compliance access ON' : 'No compliance access'}
                        >
                          Compliance{customer.products?.compliance ? ' ✓' : ''}
                        </Badge>
                        <Badge
                          variant="secondary"
                          className={`${
                            customer.products?.pentest
                              ? 'bg-blue-500 text-white'
                              : 'bg-gray-300 text-gray-600'
                          } text-xs`}
                          title={
                            customer.products?.pentestStatus
                              ? `Pentest ${customer.products.pentestStatus}`
                              : 'No pentest access'
                          }
                        >
                          Pentest{customer.products?.pentest ? ' ✓' : ''}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      {customer.founder?.signupSource || customer.founder?.signupProduct ? (
                        <div className="flex flex-col gap-1">
                          {customer.founder?.signupProduct && (
                            <Badge
                              variant="secondary"
                              className={`${
                                customer.founder.signupProduct === 'pentest'
                                  ? 'bg-blue-500'
                                  : customer.founder.signupProduct === 'compliance'
                                    ? 'bg-green-500'
                                    : 'bg-gray-400'
                              } text-white text-xs`}
                            >
                              {customer.founder.signupProduct}
                            </Badge>
                          )}
                          {customer.founder?.signupSource && (
                            <span className="text-xs text-muted-foreground" title={customer.founder.signupSource}>
                              {customer.founder.signupSource.length > 18
                                ? customer.founder.signupSource.slice(0, 18) + '…'
                                : customer.founder.signupSource}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="secondary"
                        className={`${planColors[customer.plan]} text-white`}
                      >
                        {planLabels[customer.plan]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className={`${trial.color} text-white text-xs`}>
                        {trial.label}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {customer.cardCollected ? (
                        <Badge variant="secondary" className="bg-green-500 text-white text-xs">
                          Collected
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="bg-red-500/80 text-white text-xs">
                          No card
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>{formatCurrency(customer.monthlyPriceCents)}</TableCell>
                    <TableCell>{customer.memberCount}</TableCell>
                    <TableCell>
                      <Switch
                        checked={customer.hasAccess}
                        onCheckedChange={() => handleToggleAccess(customer)}
                      />
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {formatDate(customer.createdAt)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingCustomer(customer)}
                          title="Edit customer"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setModulesCustomer(customer)}
                          title="Manage modules"
                        >
                          <Boxes className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
              {filteredCustomers?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={11} className="text-center text-muted-foreground py-8">
                    No customers found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>
      )}

      {editingCustomer && (
        <EditCustomerDialog
          customer={editingCustomer}
          onClose={() => setEditingCustomer(null)}
          onSave={handleRefresh}
        />
      )}

      <ModulesDialog
        customer={modulesCustomer}
        open={!!modulesCustomer}
        onOpenChange={(o) => {
          if (!o) setModulesCustomer(null);
        }}
      />

      {showAddClient && (
        <AddClientDialog
          onClose={() => setShowAddClient(false)}
          onSave={handleRefresh}
        />
      )}
    </div>
  );
}
