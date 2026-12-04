'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

interface ChecklistItemData {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  notes?: string;
  completedAt?: string;
}

export function ChecklistItem({
  item,
  productId,
  orgId,
}: {
  item: ChecklistItemData;
  productId: string;
  orgId: string;
}) {
  const [isCompleted, setIsCompleted] = useState(item.completed);
  const [notes, setNotes] = useState(item.notes || '');
  const [isExpanded, setIsExpanded] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const router = useRouter();
  const t = useTranslations('products');

  const handleToggle = async () => {
    const newCompleted = !isCompleted;
    setIsCompleted(newCompleted);
    setIsSaving(true);

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333'}/v1/products/${productId}/compliance-checklist/${item.id}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'X-Organization-Id': orgId,
          },
          body: JSON.stringify({ completed: newCompleted, notes }),
          credentials: 'include',
        },
      );
      if (res.ok) {
        router.refresh();
      } else {
        setIsCompleted(!newCompleted);
      }
    } catch {
      setIsCompleted(!newCompleted);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveNotes = async () => {
    setIsSaving(true);
    try {
      await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333'}/v1/products/${productId}/compliance-checklist/${item.id}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'X-Organization-Id': orgId,
          },
          body: JSON.stringify({ completed: isCompleted, notes }),
          credentials: 'include',
        },
      );
      router.refresh();
    } catch {
      // Silently fail
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="rounded-lg border p-4 transition-colors hover:bg-muted/25">
      <div className="flex items-start gap-3">
        <button
          onClick={handleToggle}
          disabled={isSaving}
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
            isCompleted
              ? 'border-green-500 bg-green-500 text-white'
              : 'border-gray-300 hover:border-primary dark:border-gray-600'
          } ${isSaving ? 'opacity-50' : ''}`}
        >
          {isCompleted && (
            <svg
              className="h-3 w-3"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={3}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M5 13l4 4L19 7"
              />
            </svg>
          )}
        </button>

        <div className="min-w-0 flex-1">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="w-full text-left"
          >
            <p
              className={`text-sm font-medium ${isCompleted ? 'text-muted-foreground line-through' : ''}`}
            >
              {item.title}
            </p>
            <p className="text-xs text-muted-foreground">{item.description}</p>
          </button>

          {isExpanded && (
            <div className="mt-3 space-y-2">
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('addNotes')}
                rows={3}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <button
                onClick={handleSaveNotes}
                disabled={isSaving}
                className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {isSaving ? t('saving') : t('saveNotes')}
              </button>
              {item.completedAt && (
                <p className="text-xs text-muted-foreground">
                  {t('completedAt')}:{' '}
                  {new Date(item.completedAt).toLocaleDateString()}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
