'use client';

import { Button } from '@matproof/ui/button';
import { Card } from '@matproof/ui';
import { isJSON } from '@/lib/utils';
import { ChevronLeft, ChevronRight, ExternalLink, MessageSquare } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { useParams } from 'next/navigation';
import { usePagination } from '@/hooks/use-pagination';

interface ContextSectionProps {
  contextEntries: Awaited<ReturnType<typeof import('../../data/queries').getContextEntries>>;
}

function isNonEmpty(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim() !== '';
  if (Array.isArray(value)) return value.some(isNonEmpty);
  if (typeof value === 'object') return Object.values(value as object).some(isNonEmpty);
  return Boolean(value);
}

function stringifyValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        // Smart format for arrays of objects with name/label/title fields
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          const obj = item as Record<string, unknown>;
          const primary = obj.name ?? obj.label ?? obj.title;
          const secondary =
            typeof primary === 'string' && obj.name && obj.title ? obj.title : null;
          if (typeof primary === 'string' && primary.trim()) {
            return typeof secondary === 'string' && secondary.trim()
              ? `${primary} (${secondary})`
              : primary;
          }
        }
        return stringifyValue(item);
      })
      .filter(Boolean)
      .join(', ');
  }
  if (typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => isNonEmpty(v))
      .map(([k, v]) => `${k}: ${stringifyValue(v)}`)
      .join(', ');
  }
  return String(value);
}

function hasValidAnswer(answer: string): boolean {
  if (!answer || answer.trim() === '') {
    return false;
  }

  if (isJSON(answer)) {
    try {
      return isNonEmpty(JSON.parse(answer));
    } catch {
      return false;
    }
  }

  return true;
}

function formatAnswer(answer: string): string {
  if (isJSON(answer)) {
    try {
      return stringifyValue(JSON.parse(answer));
    } catch {
      return answer;
    }
  }

  return answer;
}

export function ContextSection({ contextEntries }: ContextSectionProps) {
  const params = useParams();
  const orgId = params.orgId as string;

  const validEntries = contextEntries.filter((entry) => hasValidAnswer(entry.answer));

  const { currentPage, totalPages, paginatedItems, handlePageChange } = usePagination({
    items: validEntries,
    itemsPerPage: 5,
  });

  return (
    <Card id="context" className="flex flex-col h-full">
      <div className="px-6 py-4 border-b">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-muted-foreground" />
              <span className="text-base font-semibold">Context</span>
              <span className="text-sm text-muted-foreground">
                ({validEntries.length})
              </span>
            </div>
      </div>
      <div className="px-6 pb-4 pt-4 flex flex-col flex-1">
            {validEntries.length === 0 ? (
              <div className="py-4 text-center text-sm text-muted-foreground">
                No context entries found
              </div>
            ) : (
              <>
            <div className="flex flex-col gap-2 flex-1">
                  {paginatedItems.map((entry) => {
                    const formattedAnswer = formatAnswer(entry.answer);
                    return (
                      <Link
                        key={entry.id}
                        href={`/${orgId}/settings/context-hub`}
                        target="_blank"
                        rel="noopener noreferrer"
                    className="group rounded-md border border-border bg-background p-3 transition-colors hover:bg-muted/50 hover:border-primary/50 h-[82px] flex items-center"
                      >
                    <div className="flex items-start justify-between gap-2 w-full">
                          <div className="flex-1 min-w-0">
                            <h4 className="text-sm font-semibold text-foreground group-hover:text-primary">
                              {entry.question}
                            </h4>
                            {formattedAnswer && (
                              <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                                {formattedAnswer}
                              </p>
                            )}
                          </div>
                      <ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary transition-colors mt-0.5" />
                        </div>
                      </Link>
                    );
                  })}
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="mt-4 flex items-center justify-end">
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => handlePageChange(currentPage - 1)}
                        disabled={currentPage <= 1}
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <span className="text-sm font-medium min-w-[80px] text-center">
                        {currentPage} of {totalPages}
                      </span>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => handlePageChange(currentPage + 1)}
                        disabled={currentPage >= totalPages}
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
      </div>
    </Card>
  );
}
