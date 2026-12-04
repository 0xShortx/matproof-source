import { Link } from '@/i18n/navigation';
import { Badge, Card, CardContent, CardHeader, Stack } from '@matproof/ui';
import { Lock, Mail } from 'lucide-react';
import type { ComponentType } from 'react';

// 'live' = booked/entitled (clickable). 'available' = a bookable add-on the org
// hasn't enabled yet → shown with a sales-assisted "contact us" CTA (add-ons
// have no self-serve checkout). 'coming-soon' = roadmap (the hub filters these
// out; kept for completeness).
export type SecurityCardStatus = 'live' | 'available' | 'coming-soon';

export interface SecurityHubCardProps {
  title: string;
  description: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  status: SecurityCardStatus;
  href?: string;
  liveLabel: string;
  availableLabel: string;
  comingSoonLabel: string;
  comingSoonText: string;
  contactLabel: string;
}

export function SecurityHubCard({
  title,
  description,
  icon: Icon,
  status,
  href,
  liveLabel,
  availableLabel,
  comingSoonLabel,
  comingSoonText,
  contactLabel,
}: SecurityHubCardProps) {
  const badge =
    status === 'live'
      ? { label: liveLabel, variant: 'default' as const, icon: null }
      : status === 'available'
        ? { label: availableLabel, variant: 'outline' as const, icon: Lock }
        : { label: comingSoonLabel, variant: 'outline' as const, icon: null };

  const mailto =
    status === 'available'
      ? `mailto:support@matproof.com?subject=${encodeURIComponent(
          `Enable ${title}`,
        )}&body=${encodeURIComponent(
          `Hi — we'd like to enable the ${title} add-on for our workspace.`,
        )}`
      : undefined;

  const inner = (
    <Card
      className={
        status === 'live'
          ? 'h-full transition-colors hover:border-primary cursor-pointer'
          : status === 'available'
            ? 'h-full border-dashed'
            : 'h-full opacity-70'
      }
    >
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Icon size={20} />
          </div>
          <Badge variant={badge.variant} className="gap-1">
            {badge.icon ? <badge.icon className="size-3" /> : null}
            {badge.label}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <Stack gap="xs">
          <span className="font-medium text-base">{title}</span>
          <p className="text-sm text-muted-foreground line-clamp-3">{description}</p>
          {status === 'coming-soon' && (
            <p className="text-xs text-muted-foreground italic mt-2">
              {comingSoonText}
            </p>
          )}
          {status === 'available' && mailto && (
            <a
              href={mailto}
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
            >
              <Mail className="size-4" />
              {contactLabel}
            </a>
          )}
        </Stack>
      </CardContent>
    </Card>
  );

  if (status === 'live' && href) {
    return (
      <Link href={href} className="no-underline">
        {inner}
      </Link>
    );
  }

  return inner;
}
