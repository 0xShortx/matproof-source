'use client';

import { Button } from '@matproof/ui/button';
import { Input } from '@matproof/ui/input';
import { Label } from '@matproof/ui/label';
import { useActionState, useState } from 'react';
import { type DemoFormState, startDemoSandbox } from './actions';

export function DemoForm({ locale }: { locale: string }) {
  const [state, formAction, pending] = useActionState<DemoFormState, FormData>(startDemoSandbox, {});
  const [renderedAt] = useState(() => Date.now());

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="rendered_at" value={renderedAt} />
      {/* Honeypot: invisible to people, tempting to bots. */}
      <div aria-hidden="true" className="absolute -left-[10000px] h-0 w-0 overflow-hidden">
        <label htmlFor="company_website">Company website</label>
        <input id="company_website" name="company_website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="space-y-2">
        <Label htmlFor="email">Work email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@company.com"
          defaultValue={state.email}
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? 'demo-error' : undefined}
        />
      </div>

      {state.error && (
        <p id="demo-error" role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}

      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? 'Preparing your demo workspace…' : 'Open the live demo'}
      </Button>
    </form>
  );
}
