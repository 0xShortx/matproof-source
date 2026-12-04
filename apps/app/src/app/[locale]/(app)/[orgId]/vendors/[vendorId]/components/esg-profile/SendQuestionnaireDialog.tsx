'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@matproof/ui';
import { useCsrdActions } from '@/hooks/use-csrd';

const TEMPLATE_OPTIONS = [
  {
    value: 'tier1_screening',
    label: 'Tier 1 Pre-Screening',
    description: '10 questions · ~10 min · All suppliers',
    badge: 'Quick',
  },
  {
    value: 'vsme_basic',
    label: 'VSME Basic Module (B1–B11)',
    description: '25 questions · ~30 min · Suppliers < 1,000 employees',
    badge: 'VSME',
  },
  {
    value: 'full_due_diligence',
    label: 'Full Due Diligence (ESRS E1/S2/G1)',
    description: '47 questions · ~60 min · High-risk suppliers > 1,000 employees',
    badge: 'Full',
  },
  {
    value: 'climate_specific',
    label: 'Climate & GHG Deep Dive (ESRS E1)',
    description: '41 questions · ~45 min · High-emitting sectors',
    badge: 'Climate',
  },
] as const;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vendorEsgProfileId: string;
  orgId: string;
  onCreated?: () => void;
}

export function SendQuestionnaireDialog({
  open,
  onOpenChange,
  vendorEsgProfileId,
  orgId,
  onCreated,
}: Props) {
  const { createQuestionnaire } = useCsrdActions(orgId);

  const [templateType, setTemplateType] = useState<string>('tier1_screening');
  const [supplierEmail, setSupplierEmail] = useState('');
  const [reportingYear, setReportingYear] = useState(new Date().getFullYear());
  const [dueDate, setDueDate] = useState('');
  const [loading, setLoading] = useState(false);

  const selectedTemplate = TEMPLATE_OPTIONS.find((t) => t.value === templateType);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      await createQuestionnaire({
        vendorEsgProfileId,
        questionnaireType: templateType,
        reportingYear,
        sentToEmail: supplierEmail || undefined,
        dueDate: dueDate || undefined,
      });

      toast.success('Questionnaire created', {
        description: supplierEmail
          ? `Sent to ${supplierEmail}`
          : 'Saved as draft — no email sent yet.',
      });

      onOpenChange(false);
      onCreated?.();
    } catch {
      toast.error('Failed to create questionnaire');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Send ESG Questionnaire</DialogTitle>
          <DialogDescription>
            Choose a template and optionally send it to the supplier via email. You can also save as
            a draft and send later.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Template picker */}
          <div className="space-y-2">
            <Label>Questionnaire template</Label>
            <Select value={templateType} onValueChange={setTemplateType}>
              <SelectTrigger>
                <SelectValue placeholder="Select a template" />
              </SelectTrigger>
              <SelectContent>
                {TEMPLATE_OPTIONS.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    <span className="font-medium">{t.label}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedTemplate && (
              <p className="text-xs text-muted-foreground">{selectedTemplate.description}</p>
            )}
          </div>

          {/* Reporting year */}
          <div className="space-y-2">
            <Label htmlFor="reporting-year">Reporting year</Label>
            <Input
              id="reporting-year"
              type="number"
              min={2020}
              max={2035}
              value={reportingYear}
              onChange={(e) => setReportingYear(Number(e.target.value))}
              required
            />
          </div>

          {/* Supplier email (optional) */}
          <div className="space-y-2">
            <Label htmlFor="supplier-email">
              Supplier email{' '}
              <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="supplier-email"
              type="email"
              placeholder="contact@supplier.com"
              value={supplierEmail}
              onChange={(e) => setSupplierEmail(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Leave blank to save as draft. The supplier receives a secure link to fill in the form.
            </p>
          </div>

          {/* Due date (optional) */}
          <div className="space-y-2">
            <Label htmlFor="due-date">
              Due date{' '}
              <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="due-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              min={new Date().toISOString().split('T')[0]}
            />
          </div>

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Creating…' : supplierEmail ? 'Send questionnaire' : 'Save as draft'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
