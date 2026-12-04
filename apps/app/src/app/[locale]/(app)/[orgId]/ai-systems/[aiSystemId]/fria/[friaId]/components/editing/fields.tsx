'use client';

import { Input, Textarea } from '@matproof/ui';

/**
 * Minimal form-field primitives shared across the FRIA section editors.
 *
 * Layout shell (label + helper + error) is local to this file because the
 * shadcn Form primitives in @matproof/ui are RHF-coupled and these
 * editors deliberately use plain controlled inputs (no form library —
 * each section editor is a tiny 1-PATCH-per-save state machine).
 *
 * Controls themselves now use @matproof/ui Input/Textarea so the
 * focus-visible ring, dark-mode background, and disabled styling match
 * the rest of the matproof shell.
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
  // Native <select> stays (matproof's Select primitive is shadcn's
  // Radix wrapper which auto-focuses + opens in a popover — heavier
  // than the FRIA editors want). We do add `color-scheme: light dark`
  // so Windows dark-mode renders the option list with the right palette.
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
  disabled,
}: {
  id: string;
  label: string;
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <FieldShell
      label={label}
      htmlFor={id}
      helper="One item per line — empty lines are ignored."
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
