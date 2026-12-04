'use client';

import { Badge } from '@matproof/ui/badge';
import { Card, CardContent } from '@matproof/ui/card';
import { Input } from '@matproof/ui/input';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState } from 'react';

type Baustein = {
  id: string;
  code: string;
  titleDe: string;
  titleEn: string;
  descriptionDe: string;
  layer: string;
  scope: string;
  anforderungenBasis: string[];
  anforderungenStandard: string[];
  anforderungenHoch: string[];
};

const LAYER_ORDER = ['ISMS', 'ORP', 'CON', 'OPS', 'DER', 'APP', 'SYS', 'NET', 'INF'];

// BSI layer codes are 3-letter prefixes — the code itself carries the visual
// distinction. Use a uniform muted tag styling so the catalog stays on-brand.
const LAYER_BADGE: Record<string, string> = {
  ISMS: 'bg-muted text-muted-foreground border-border font-mono',
  ORP: 'bg-muted text-muted-foreground border-border font-mono',
  CON: 'bg-primary/10 text-primary border-primary/30 font-mono',
  OPS: 'bg-muted text-muted-foreground border-border font-mono',
  DER: 'bg-muted text-muted-foreground border-border font-mono',
  APP: 'bg-muted text-muted-foreground border-border font-mono',
  SYS: 'bg-muted text-muted-foreground border-border font-mono',
  NET: 'bg-muted text-muted-foreground border-border font-mono',
  INF: 'bg-muted text-muted-foreground border-border font-mono',
};

export function BausteinClient({ bausteine }: { bausteine: Baustein[] }) {
  const t = useTranslations('securityHub.bsiKompendium');
  const [search, setSearch] = useState('');
  const [layerFilter, setLayerFilter] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const rowRefs = useRef<Map<string, HTMLDivElement | null>>(new Map());

  // Honor URL hash: /bsi-kompendium#ISMS.1 — auto-expand + scroll
  // when the BausteineCrosswalkCard deep-links from an Asset detail page.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash.slice(1);
    if (!hash) return;
    const decoded = decodeURIComponent(hash);
    const target = bausteine.find((b) => b.code === decoded);
    if (!target) return;
    // Clear filters so the target Baustein is visible regardless of the
    // filter state the user last had.
    setLayerFilter(new Set());
    setSearch('');
    setExpanded((prev) => {
      const next = new Set(prev);
      next.add(target.id);
      return next;
    });
    // Scroll into view next tick (after render expanded card)
    setTimeout(() => {
      const el = rowRefs.current.get(target.id);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  }, [bausteine]);

  const layers = useMemo(
    () =>
      Array.from(new Set(bausteine.map((b) => b.layer))).sort(
        (a, b) => LAYER_ORDER.indexOf(a) - LAYER_ORDER.indexOf(b),
      ),
    [bausteine],
  );

  const toggleLayer = (layer: string) =>
    setLayerFilter((prev) => {
      const next = new Set(prev);
      if (next.has(layer)) next.delete(layer);
      else next.add(layer);
      return next;
    });

  const toggleExpand = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bausteine.filter((b) => {
      if (layerFilter.size > 0 && !layerFilter.has(b.layer)) return false;
      if (q.length === 0) return true;
      return (
        b.code.toLowerCase().includes(q) ||
        b.titleDe.toLowerCase().includes(q) ||
        b.titleEn.toLowerCase().includes(q) ||
        b.descriptionDe.toLowerCase().includes(q)
      );
    });
  }, [bausteine, search, layerFilter]);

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
            {layers.map((layer) => (
              <button
                key={layer}
                type="button"
                onClick={() => toggleLayer(layer)}
                className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                  layerFilter.has(layer)
                    ? 'border-foreground bg-foreground text-background'
                    : 'border-border bg-background text-muted-foreground hover:bg-muted'
                }`}
              >
                {t(`layers.${layer}`)}
              </button>
            ))}
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          {t('filters.resultCount', { shown: filtered.length, total: bausteine.length })}
        </p>

        <div className="space-y-2">
          {filtered.map((b) => {
            const isOpen = expanded.has(b.id);
            const totalAnforderungen =
              b.anforderungenBasis.length +
              b.anforderungenStandard.length +
              b.anforderungenHoch.length;

            return (
              <div
                key={b.id}
                id={b.code}
                ref={(el) => {
                  rowRefs.current.set(b.id, el);
                }}
                className="rounded-lg border border-border"
              >
                <button
                  type="button"
                  onClick={() => toggleExpand(b.id)}
                  className="flex w-full items-start justify-between gap-3 p-3 text-left transition-colors hover:bg-muted/30"
                >
                  <div className="flex items-start gap-2 flex-1 min-w-0">
                    {isOpen ? (
                      <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-medium">{b.code}</span>
                        <span className="font-medium">{b.titleDe}</span>
                        <span className="text-sm text-muted-foreground">· {b.titleEn}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <Badge variant="outline" className={LAYER_BADGE[b.layer]}>
                      {t(`layers.${b.layer}`)}
                    </Badge>
                    <span className="text-[10px] text-muted-foreground">
                      {t('anforderungenCount', { count: totalAnforderungen })}
                    </span>
                  </div>
                </button>
                {isOpen && (
                  <div className="border-t border-border bg-muted/10 p-3 space-y-3">
                    <p className="whitespace-pre-line text-sm text-muted-foreground">
                      {b.descriptionDe}
                    </p>
                    {b.anforderungenBasis.length > 0 && (
                      <div>
                        <p className="text-xs uppercase text-muted-foreground">
                          {t('tiers.basis')} ({b.anforderungenBasis.length})
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {b.anforderungenBasis.map((a) => (
                            <Badge key={a} variant="secondary" className="font-mono text-[10px]">
                              {a}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                    {b.anforderungenStandard.length > 0 && (
                      <div>
                        <p className="text-xs uppercase text-muted-foreground">
                          {t('tiers.standard')} ({b.anforderungenStandard.length})
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {b.anforderungenStandard.map((a) => (
                            <Badge key={a} variant="outline" className="font-mono text-[10px]">
                              {a}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                    {b.anforderungenHoch.length > 0 && (
                      <div>
                        <p className="text-xs uppercase text-muted-foreground">
                          {t('tiers.hoch')} ({b.anforderungenHoch.length})
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {b.anforderungenHoch.map((a) => (
                            <Badge key={a} variant="outline" className="font-mono text-[10px]">
                              {a}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {filtered.length === 0 && (
            <p className="py-12 text-center text-sm text-muted-foreground">
              {t('filters.emptyState')}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
