'use client';

import { Input, Textarea } from '@matproof/ui';

/**
 * Form-field primitives shared across the Annex IV section editors.
 * Direct port of the FRIA editor's fields.tsx, with one addition: a
 * generic ArrayField for sections that hold lists of typed objects
 * (performanceMetrics, identifiedRisks, changeLog, etc.).
 */

interface FieldShellProps {
  label: string;
  htmlFor?: string;
  helper?: string;
  children: React.ReactNode;
}

function FieldShell({ label, htmlFor, helper, children }: FieldShellProps) {
  return (
    <label htmlFor={htmlFor} className="block">
      <span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <div className="mt-1">{children}</div>
      {helper && <p className="mt-1 text-xs text-muted-foreground">{helper}</p>}
    </label>
  );
}

export function TextField({
  id,
  label,
  value,
  onChange,
  placeholder,
  disabled,
  multiline,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  disabled?: boolean;
  multiline?: boolean;
}) {
  if (multiline) {
    return (
      <FieldShell label={label} htmlFor={id}>
        <Textarea
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete="off"
          rows={3}
        />
      </FieldShell>
    );
  }
  return (
    <FieldShell label={label} htmlFor={id}>
      <Input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        autoComplete="off"
      />
    </FieldShell>
  );
}

export function SelectField<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  id: string;
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <FieldShell label={label} htmlFor={id}>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        disabled={disabled}
        style={{ colorScheme: 'light dark' }}
        className="border-input bg-background flex h-9 w-full rounded-sm border px-3 py-2 text-sm transition-colors focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export function ChipArrayField({
  id,
  label,
  value,
  onChange,
  placeholder,
  helper,
  disabled,
}: {
  id: string;
  label: string;
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  helper?: string;
  disabled?: boolean;
}) {
  return (
    <FieldShell
      label={label}
      htmlFor={id}
      helper={helper ?? 'One item per line — empty lines are ignored.'}
    >
      <Textarea
        id={id}
        value={value.join('\n')}
        onChange={(e) =>
          onChange(
            e.target.value
              .split('\n')
              .map((s) => s.trim())
              .filter((s) => s.length > 0),
          )
        }
        placeholder={placeholder}
        disabled={disabled}
        autoComplete="off"
        rows={4}
      />
      {value.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {value.map((v, i) => (
            <span
              key={`${i}-${v}`}
              className="inline-flex items-center rounded-full border bg-muted/40 px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
            >
              {v}
            </span>
          ))}
        </div>
      )}
    </FieldShell>
  );
}

/**
 * Add/remove/edit a list of typed objects. Each row renders via
 * `renderRow`, which receives the row state, an update callback, and the
 * row index. The form caller is responsible for building the default
 * shape on `add` and for choosing the rowLabel (e.g. "Risk", "Change",
 * "Standard").
 */
export function ArrayField<T>({
  label,
  rows,
  setRows,
  newRow,
  rowLabel,
  removeLabel,
  addLabel,
  emptyText,
  renderRow,
}: {
  label: string;
  rows: T[];
  setRows: (rows: T[]) => void;
  newRow: () => T;
  rowLabel: (index: number) => string;
  removeLabel: string;
  addLabel: string;
  emptyText: string;
  renderRow: (row: T, update: (patch: Partial<T>) => void, index: number) => React.ReactNode;
}) {
  return (
    <div className="space-y-3">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </h4>
      {rows.length === 0 && (
        <p className="rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground">
          {emptyText}
        </p>
      )}
      {rows.map((row, i) => (
        <div key={i} className="rounded-md border p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {rowLabel(i)}
            </span>
            <button
              type="button"
              onClick={() => setRows(rows.filter((_, j) => j !== i))}
              className="text-xs text-destructive hover:underline"
            >
              {removeLabel}
            </button>
          </div>
          {renderRow(
            row,
            (patch) =>
              setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r))),
            i,
          )}
        </div>
      ))}
      <button
        type="button"
        onClick={() => setRows([...rows, newRow()])}
        className="rounded-md border bg-background px-3 py-1.5 text-sm font-medium hover:bg-muted"
      >
        + {addLabel}
      </button>
    </div>
  );
}

export function CheckboxField({
  id,
  label,
  checked,
  onChange,
  disabled,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center gap-2 text-sm">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
        className="h-4 w-4 rounded border focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden disabled:opacity-60"
      />
      <span>{label}</span>
    </label>
  );
}
