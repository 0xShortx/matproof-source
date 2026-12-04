import { IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export class UpdateCustomerDto {
  @IsOptional()
  @IsIn(['starter', 'professional', 'enterprise'])
  plan?: 'starter' | 'professional' | 'enterprise';

  // Custom monthly price (EUR cents). Besides the MRR view, this is the price
  // the org's NEXT self-serve Stripe checkout charges (yearly = 10 ×), via an
  // inline Stripe price on the self-serve product. null = list price.
  // Existing subscriptions are not changed.
  @IsOptional()
  @IsNumber()
  @IsInt()
  @Min(100)
  @Max(10_000_000)
  monthlyPriceCents?: number | null;

  @IsOptional()
  @IsString()
  billingEmail?: string | null;

  @IsOptional()
  @IsString()
  contractStart?: string | null;

  @IsOptional()
  @IsString()
  contractEnd?: string | null;

  @IsOptional()
  @IsString()
  adminNotes?: string | null;

  // ISO date string, or null to clear the trial. When the org has a Stripe
  // subscription that is still `trialing`, the service pushes the same date to
  // Stripe so the two never drift apart (see PR #329).
  @IsOptional()
  @IsString()
  trialEndsAt?: string | null;
}

export class ToggleAccessDto {
  @IsBoolean()
  hasAccess: boolean;
}

export class SetModuleDto {
  @IsString()
  moduleKey: string;

  @IsBoolean()
  enabled: boolean;

  @IsOptional()
  @IsIn(['manual', 'stripe', 'trial'])
  source?: 'manual' | 'stripe' | 'trial';

  // ISO date string; when set with enabled=true, marks a time-boxed trial.
  @IsOptional()
  @IsString()
  expiresAt?: string | null;

  @IsOptional()
  @IsString()
  note?: string | null;
}

export class SetBudgetDto {
  @IsNumber()
  capUsd!: number;
}
