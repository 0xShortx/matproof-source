'use client';

import { cn } from '@matproof/ui';
import { forwardRef } from 'react';
import PhoneInputLib, { type Country } from 'react-phone-number-input';
import 'react-phone-number-input/style.css';

interface PhoneInputProps {
  value?: string;
  onChange: (value: string | undefined) => void;
  defaultCountry?: Country;
  placeholder?: string;
  autoFocus?: boolean;
  'data-testid'?: string;
  className?: string;
}

/**
 * International phone number input with country flag + code selector.
 * Produces E.164 format (e.g. "+4915112345678") on change, matching the
 * regex validation in the shipping schema.
 *
 * Default country is Germany since Matproof's primary market is the EU.
 * Users can switch country from the dropdown.
 */
export const PhoneInput = forwardRef<HTMLInputElement, PhoneInputProps>(
  ({ value, onChange, defaultCountry = 'DE', placeholder, autoFocus, className, ...rest }, ref) => {
    return (
      <div
        className={cn(
          'flex h-9 items-center gap-2 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors',
          'focus-within:ring-1 focus-within:ring-ring',
          'has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50',
          className,
        )}
      >
        <PhoneInputLib
          international
          countryCallingCodeEditable={false}
          defaultCountry={defaultCountry}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoFocus={autoFocus}
          inputComponent={BareInput}
          numberInputProps={{ ref, 'data-testid': rest['data-testid'] }}
          className="matproof-phone-input flex-1 flex items-center gap-2"
        />
      </div>
    );
  },
);

PhoneInput.displayName = 'PhoneInput';

/**
 * Unstyled inner input — parent div owns the border/focus ring so the country
 * flag dropdown feels part of the same field.
 */
const BareInput = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'flex-1 bg-transparent outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed',
        className,
      )}
      {...props}
    />
  ),
);

BareInput.displayName = 'BareInput';
