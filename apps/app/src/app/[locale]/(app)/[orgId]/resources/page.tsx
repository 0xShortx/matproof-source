'use client';

import PageWithBreadcrumb from '@/components/pages/PageWithBreadcrumb';
import { Card, CardContent, CardHeader, CardTitle } from '@matproof/ui/card';
import { Button } from '@matproof/ui/button';
import { FileText, Download, BookOpen, CheckSquare, Globe, Leaf } from 'lucide-react';
import { useTranslations } from 'next-intl';

export default function ResourcesPage() {
  const t = useTranslations('resources');

  const DOCUMENTS = [
    {
      title: t('clientOnboardingGuide'),
      titleDe: t('clientOnboardingGuideDe'),
      description: t('clientOnboardingGuideDescription'),
      descriptionDe: t('clientOnboardingGuideDescriptionDe'),
      href: '/docs/CLIENT-ONBOARDING.html',
      hrefDe: '/docs/CLIENT-ONBOARDING-DE.html',
      icon: BookOpen,
      tags: [t('tagGettingStarted'), t('tagAllFrameworks')],
    },
    {
      title: t('userGuide'),
      description: t('userGuideDescription'),
      href: '/docs/USER-GUIDE.html',
      icon: FileText,
      tags: [t('tagReference'), t('tagAllFeatures')],
    },
    {
      title: t('complianceQuickstartChecklist'),
      description: t('complianceQuickstartChecklistDescription'),
      href: '/docs/DORA-QUICKSTART-CHECKLIST.html',
      icon: CheckSquare,
      tags: [t('tagChecklist'), t('tag30DayPlan')],
    },
    {
      title: t('csrdGuide'),
      description: t('csrdGuideDescription'),
      href: '/docs/CSRD-GUIDE.html',
      icon: Leaf,
      tags: [t('tagCsrd'), t('tagSupplyChain')],
    },
  ] as const;

  return (
    <PageWithBreadcrumb
      breadcrumbs={[{ label: t('breadcrumb'), current: true }]}
      className="px-6"
    >
      <div className="mb-6">
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <p className="text-muted-foreground mt-1">
          {t('subtitle')}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {DOCUMENTS.map((doc) => (
          <Card key={doc.title} className="flex flex-col">
            <CardHeader className="pb-3">
              <div className="flex items-start gap-3">
                <div className="bg-primary/10 text-primary flex h-10 w-10 shrink-0 items-center justify-center rounded-lg">
                  <doc.icon className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-base">{doc.title}</CardTitle>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {doc.tags.map((tag) => (
                      <span
                        key={tag}
                        className="bg-muted text-muted-foreground inline-flex rounded px-1.5 py-0.5 text-xs"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="flex grow flex-col">
              <p className="text-muted-foreground mb-4 text-sm">
                {doc.description}
              </p>
              <div className="mt-auto flex flex-wrap gap-2">
                <a href={doc.href} target="_blank" rel="noopener noreferrer">
                  <Button variant="outline" size="sm">
                    <Download className="mr-1.5 h-4 w-4" />
                    {t('english')}
                  </Button>
                </a>
                {'hrefDe' in doc && doc.hrefDe && (
                  <a href={doc.hrefDe} target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" size="sm">
                      <Globe className="mr-1.5 h-4 w-4" />
                      {t('deutsch')}
                    </Button>
                  </a>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="bg-muted/50 mt-8 rounded-lg border p-4">
        <p className="text-muted-foreground text-sm">
          <strong>{t('tip')}:</strong> {t('tipDescription')}
        </p>
      </div>
    </PageWithBreadcrumb>
  );
}
