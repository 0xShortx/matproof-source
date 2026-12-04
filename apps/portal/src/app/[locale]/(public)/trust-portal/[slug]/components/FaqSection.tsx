'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { FaqItem } from '../../../types/trust';
import { ChevronDown } from 'lucide-react';

interface FaqSectionProps {
  faqs: FaqItem[];
}

export function FaqSection({ faqs }: FaqSectionProps) {
  const t = useTranslations('trust');
  const sorted = [...faqs].sort((a, b) => a.order - b.order);

  return (
    <div>
      <h2 className="text-xl font-semibold mb-4">
        {t('faq.title')}
      </h2>
      <div className="space-y-2">
        {sorted.map((faq, i) => (
          <FaqAccordionItem key={faq.id ?? i} faq={faq} />
        ))}
      </div>
    </div>
  );
}

function FaqAccordionItem({ faq }: { faq: FaqItem }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border rounded-lg">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium hover:bg-muted/50 transition-colors"
      >
        <span>{faq.question}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <div className="border-t px-4 py-3 text-sm text-muted-foreground whitespace-pre-wrap">
          {faq.answer}
        </div>
      )}
    </div>
  );
}
