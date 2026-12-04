'use client';

import { Button } from '@matproof/ui/button';
import { Card, CardContent } from '@matproof/ui/card';
import { Input } from '@matproof/ui/input';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@matproof/ui/accordion';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';

type Threat = {
  id: string;
  code: string;
  titleDe: string;
  titleEn: string;
  descriptionDe: string;
  category: string;
  cia: string[];
};

// Subtle on-brand accent strip per category — uses CSS variable opacity, no rainbow Tailwind.
const CATEGORY_ACCENT: Record<string, string> = {
  'force-majeure': 'before:bg-foreground/30',
  physical: 'before:bg-foreground/30',
  technical: 'before:bg-primary',
  organizational: 'before:bg-foreground/30',
  human: 'before:bg-foreground/30',
};

const CATEGORY_ORDER = ['force-majeure', 'physical', 'technical', 'organizational', 'human'];

export function ThreatCatalogClient({ threats }: { threats: Threat[] }) {
  const t = useTranslations('securityHub.threatCatalog');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<Set<string>>(new Set());
  const [expandAll, setExpandAll] = useState(false);

  const categories = useMemo(
    () =>
      Array.from(new Set(threats.map((tt) => tt.category))).sort(
        (a, b) => CATEGORY_ORDER.indexOf(a) - CATEGORY_ORDER.indexOf(b),
      ),
    [threats],
  );

  const toggleCategory = (cat: string) => {
    setCategoryFilter((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return threats.filter((tt) => {
      if (categoryFilter.size > 0 && !categoryFilter.has(tt.category)) return false;
      if (q.length === 0) return true;
      return (
        tt.code.toLowerCase().includes(q) ||
        tt.titleDe.toLowerCase().includes(q) ||
        tt.titleEn.toLowerCase().includes(q) ||
        tt.descriptionDe.toLowerCase().includes(q)
      );
    });
  }, [threats, search, categoryFilter]);

  const grouped = useMemo(() => {
    const map = new Map<string, Threat[]>();
    for (const threat of filtered) {
      const bucket = map.get(threat.category) ?? [];
      bucket.push(threat);
      map.set(threat.category, bucket);
    }
    return Array.from(map.entries()).sort(
      (a, b) => CATEGORY_ORDER.indexOf(a[0]) - CATEGORY_ORDER.indexOf(b[0]),
    );
  }, [filtered]);

  const hasActiveSearch = search.trim().length > 0;
  const accordionValue = expandAll || hasActiveSearch ? filtered.map((tt) => tt.id) : undefined;

  return (
    <Card>
      <CardContent className="space-y-4 pt-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Input
            placeholder={t('filters.searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="sm:max-w-xs"
          />
          <div className="flex flex-wrap gap-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => toggleCategory(cat)}
                className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                  categoryFilter.has(cat)
                    ? 'border-foreground bg-foreground text-background'
                    : 'border-border bg-background text-muted-foreground hover:bg-muted'
                }`}
              >
                {t(`categories.${cat.replace('-', '_')}`)}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            {t('filters.resultCount', { shown: filtered.length, total: threats.length })}
          </p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setExpandAll((v) => !v)}
            disabled={hasActiveSearch}
            className="text-xs"
          >
            {expandAll ? t('collapseAll') : t('expandAll')}
          </Button>
        </div>

        {grouped.length === 0 && (
          <p className="py-12 text-center text-sm text-muted-foreground">
            {t('filters.emptyState')}
          </p>
        )}

        <div className="space-y-6">
          {grouped.map(([category, items]) => (
            <section
              key={category}
              className={`relative space-y-2 pl-3 before:absolute before:left-0 before:top-1 before:bottom-2 before:w-0.5 before:rounded-full ${CATEGORY_ACCENT[category]}`}
            >
              <div className="flex items-baseline gap-2 border-b border-border pb-2">
                <h3 className="text-sm font-semibold text-foreground">
                  {t(`categories.${category.replace('-', '_')}`)}
                </h3>
                <span className="text-xs text-muted-foreground">
                  {t('groupCount', { count: items.length })}
                </span>
              </div>

              <Accordion
                type="multiple"
                value={accordionValue}
                onValueChange={() => {
                  /* controlled when expandAll / search active; otherwise Radix tracks internally */
                }}
                className="divide-y divide-border"
              >
                {items.map((threat) => (
                  <AccordionItem
                    key={threat.id}
                    value={threat.id}
                    className="border-b-0 border-t-0"
                  >
                    <AccordionTrigger className="py-3 hover:bg-muted/30 px-2 -mx-2 rounded-md">
                      <div className="flex flex-1 items-center gap-3 pr-2 text-left">
                        <span className="font-mono text-sm font-medium tabular-nums shrink-0">
                          {threat.code}
                        </span>
                        <span className="text-sm font-medium truncate">{threat.titleDe}</span>
                        <span className="text-xs text-muted-foreground truncate hidden md:inline">
                          · {threat.titleEn}
                        </span>
                        <div className="ml-auto flex gap-1 shrink-0">
                          {threat.cia.map((letter) => (
                            <span
                              key={letter}
                              className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] leading-tight"
                              title={t(`cia.${letter}`)}
                            >
                              {letter}
                            </span>
                          ))}
                        </div>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="px-2">
                      <p className="whitespace-pre-line text-sm text-muted-foreground">
                        {threat.descriptionDe}
                      </p>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </section>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
