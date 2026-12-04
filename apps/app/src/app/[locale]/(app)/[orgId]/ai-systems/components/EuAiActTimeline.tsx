import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import { Badge } from '@matproof/ui/badge';
import { CheckCircle2, Clock, Calendar } from 'lucide-react';

type Milestone = {
  date: string; // YYYY-MM-DD
  label: string;
  description: string;
  article: string;
};

const MILESTONES: Milestone[] = [
  {
    date: '2025-08-02',
    label: 'GPAI obligations begin',
    description:
      'General-purpose AI model providers must meet Article 53 transparency, copyright, and technical documentation duties. Systemic-risk GPAI providers (≥10²⁵ FLOPs) must additionally meet Article 55 evaluation, cybersecurity, and reporting obligations.',
    article: 'Art. 51–55, 111(3)',
  },
  {
    date: '2026-08-02',
    label: 'Transparency obligations begin',
    description:
      'Article 50 transparency duties start applying: telling people they are interacting with an AI system, disclosing AI-generated content and deep fakes, and disclosing emotion recognition or biometric categorisation. Machine-readable marking of AI-generated content has a grace period until 2 December 2026 for systems already on the market.',
    article: 'Art. 50',
  },
  {
    date: '2027-12-02',
    label: 'High-risk AI obligations begin (Annex III)',
    description:
      'Stand-alone high-risk AI systems listed in Annex III must comply: risk classification, risk management, data governance, technical documentation, logging, human oversight, conformity assessment, CE marking, registration, and deployer Fundamental Rights Impact Assessments. Deferred from 2 August 2026 by the Digital Omnibus on AI.',
    article: 'Art. 6–27, 43, 49',
  },
  {
    date: '2028-08-02',
    label: 'High-risk AI obligations begin (Annex I, embedded)',
    description:
      'High-risk AI systems embedded in products already covered by Union harmonisation legislation (medical devices, machinery, toys) must comply. Deferred from 2 August 2027 by the Digital Omnibus on AI.',
    article: 'Art. 6(1), Annex I',
  },
];

function statusFor(milestone: Milestone, now: Date): {
  label: string;
  variant: 'default' | 'secondary' | 'outline';
  Icon: typeof Clock;
} {
  const target = new Date(milestone.date + 'T00:00:00.000Z');
  const diffDays = Math.ceil((target.getTime() - now.getTime()) / 86400000);
  if (diffDays < 0) return { label: 'In effect', variant: 'default', Icon: CheckCircle2 };
  if (diffDays === 0) return { label: 'Today', variant: 'default', Icon: Clock };
  if (diffDays <= 30) return { label: `${diffDays} days away`, variant: 'default', Icon: Clock };
  if (diffDays <= 365) return { label: `${diffDays} days away`, variant: 'secondary', Icon: Calendar };
  return { label: `${Math.round(diffDays / 365)}y away`, variant: 'outline', Icon: Calendar };
}

export function EuAiActTimeline() {
  const now = new Date();

  return (
    <Card>
      <CardHeader>
        <CardTitle>EU AI Act applicability timeline</CardTitle>
        <CardDescription>
          Phased dates from Article 111. Use this to schedule readiness work for each tier of obligations.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="relative ml-4 border-l border-border">
          {MILESTONES.map((m) => {
            const s = statusFor(m, now);
            const Icon = s.Icon;
            return (
              <li key={m.date} className="mb-6 ml-6 last:mb-0">
                <span className="absolute -left-3 flex h-6 w-6 items-center justify-center rounded-full bg-background ring-4 ring-background">
                  <Icon className="h-4 w-4 text-muted-foreground" />
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-medium">{m.label}</h4>
                  <Badge variant={s.variant}>{s.label}</Badge>
                  <time className="text-xs text-muted-foreground">
                    {new Date(m.date).toLocaleDateString(undefined, {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </time>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{m.description}</p>
                <p className="mt-1 text-xs text-muted-foreground/80">{m.article}</p>
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}
