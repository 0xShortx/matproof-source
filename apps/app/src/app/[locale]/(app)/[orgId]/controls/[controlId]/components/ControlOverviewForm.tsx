'use client';

import { updateControlAction } from '@/actions/controls/update-control-action';
import { MAX_SENSIBLE_DATE_INPUT, MIN_SENSIBLE_DATE_INPUT } from '@matproof/utils/dates';
import { Input } from '@matproof/ui/input';
import { Label } from '@matproof/ui/label';
import { Textarea } from '@matproof/ui/textarea';
import { Check, Loader2 } from 'lucide-react';
import { useAction } from 'next-safe-action/hooks';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

interface ControlOverviewFormProps {
  control: {
    id: string;
    name: string;
    description: string;
    lastReviewDate: Date | null;
    nextReviewDate: Date | null;
  };
}

/** `Date` to the `yyyy-mm-dd` an `<input type="date">` expects. */
function toDateInput(value: Date | null): string {
  if (!value) return '';
  return value.toISOString().slice(0, 10);
}

type FieldName = 'name' | 'description' | 'lastReviewDate' | 'nextReviewDate';

/**
 * First human-readable message out of a next-safe-action validation tree.
 *
 * The tree nests `_errors: string[]` at the root and under each field, so there
 * is no flat `fieldErrors` to read. Walk it and take the first string; that is
 * the field the user was in, because only one field commits per blur.
 */
function firstValidationMessage(errors: unknown): string | undefined {
  if (!errors || typeof errors !== 'object') return undefined;
  const node = errors as { _errors?: unknown };
  if (Array.isArray(node._errors)) {
    const message = node._errors.find((entry): entry is string => typeof entry === 'string');
    if (message) return message;
  }
  for (const [key, value] of Object.entries(errors)) {
    if (key === '_errors') continue;
    const nested = firstValidationMessage(value);
    if (nested) return nested;
  }
  return undefined;
}

/**
 * The Overview tab of a control.
 *
 * This page had no form at all before: five tabs, a Delete button, nothing
 * editable. A customer following a link to their own control could read it and
 * delete it, and nothing else.
 *
 * Saves on blur, which is the rule for detail pages. Sheets and dialogs keep an
 * explicit Save button. The rule is written down in
 * `docs/beta-feedback-2026-08/06-save-and-dates.md`; the point is that a user
 * can predict which one they are looking at, not that one is better.
 */
export function ControlOverviewForm({ control }: ControlOverviewFormProps) {
  const [values, setValues] = useState({
    name: control.name,
    description: control.description,
    lastReviewDate: toDateInput(control.lastReviewDate),
    nextReviewDate: toDateInput(control.nextReviewDate),
  });
  const [savedField, setSavedField] = useState<FieldName | null>(null);
  const [pendingField, setPendingField] = useState<FieldName | null>(null);

  // The server is the source of truth after a revalidate. Without this the
  // inputs keep whatever the user typed even when the save was rejected.
  useEffect(() => {
    setValues({
      name: control.name,
      description: control.description,
      lastReviewDate: toDateInput(control.lastReviewDate),
      nextReviewDate: toDateInput(control.nextReviewDate),
    });
  }, [control.name, control.description, control.lastReviewDate, control.nextReviewDate]);

  const { execute } = useAction(updateControlAction, {
    onSuccess: ({ data }) => {
      if (data?.success === false) {
        toast.error(data.error ?? 'Could not save');
        setPendingField(null);
        return;
      }
      const field = pendingField;
      setPendingField(null);
      setSavedField(field);
    },
    onError: ({ error }) => {
      setPendingField(null);
      // A zod message is the useful one. "Something went wrong" is not.
      toast.error(
        firstValidationMessage(error.validationErrors) ?? error.serverError ?? 'Could not save',
      );
    },
  });

  // Clear the tick a few seconds after it appears, so it marks the save rather
  // than becoming permanent furniture.
  useEffect(() => {
    if (!savedField) return;
    const timer = setTimeout(() => setSavedField(null), 2500);
    return () => clearTimeout(timer);
  }, [savedField]);

  const commit = (field: FieldName) => {
    const unchanged =
      (field === 'name' && values.name === control.name) ||
      (field === 'description' && values.description === control.description) ||
      (field === 'lastReviewDate' &&
        values.lastReviewDate === toDateInput(control.lastReviewDate)) ||
      (field === 'nextReviewDate' && values.nextReviewDate === toDateInput(control.nextReviewDate));
    if (unchanged) return;

    setPendingField(field);
    execute({
      id: control.id,
      name: values.name,
      description: values.description,
      lastReviewDate: values.lastReviewDate,
      nextReviewDate: values.nextReviewDate,
    });
  };

  const marker = (field: FieldName) => {
    if (pendingField === field) {
      return <Loader2 className="text-muted-foreground size-3.5 animate-spin" aria-hidden />;
    }
    if (savedField === field) {
      return (
        <span className="text-muted-foreground flex items-center gap-1 text-xs">
          <Check className="size-3.5" aria-hidden />
          Saved
        </span>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex h-5 items-center justify-between">
          <Label htmlFor="control-name">Name</Label>
          {marker('name')}
        </div>
        <Input
          id="control-name"
          value={values.name}
          onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))}
          onBlur={() => commit('name')}
        />
      </div>

      <div className="space-y-2">
        <div className="flex h-5 items-center justify-between">
          <Label htmlFor="control-description">Description</Label>
          {marker('description')}
        </div>
        <Textarea
          id="control-description"
          rows={6}
          value={values.description}
          onChange={(e) => setValues((v) => ({ ...v, description: e.target.value }))}
          onBlur={() => commit('description')}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <div className="flex h-5 items-center justify-between">
            <Label htmlFor="control-last-review">Last review</Label>
            {marker('lastReviewDate')}
          </div>
          <Input
            id="control-last-review"
            type="date"
            min={MIN_SENSIBLE_DATE_INPUT}
            max={MAX_SENSIBLE_DATE_INPUT}
            value={values.lastReviewDate}
            onChange={(e) => setValues((v) => ({ ...v, lastReviewDate: e.target.value }))}
            onBlur={() => commit('lastReviewDate')}
          />
        </div>

        <div className="space-y-2">
          <div className="flex h-5 items-center justify-between">
            <Label htmlFor="control-next-review">Next review</Label>
            {marker('nextReviewDate')}
          </div>
          <Input
            id="control-next-review"
            type="date"
            min={MIN_SENSIBLE_DATE_INPUT}
            max={MAX_SENSIBLE_DATE_INPUT}
            value={values.nextReviewDate}
            onChange={(e) => setValues((v) => ({ ...v, nextReviewDate: e.target.value }))}
            onBlur={() => commit('nextReviewDate')}
          />
        </div>
      </div>
    </div>
  );
}
