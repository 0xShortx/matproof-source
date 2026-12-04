'use client';

import { useState, useCallback } from 'react';
import { toast } from 'sonner';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'https://api.matproof.com';

interface Response {
  id: string;
  questionKey: string;
  questionText: string;
  esrsRef: string | null;
  questionType: string;
  answerBoolean: boolean | null;
  answerNumeric: number | null;
  answerText: string | null;
  answerOptions: string[];
  status: string;
}

interface QuestionnaireData {
  id: string;
  questionnaireType: string;
  reportingYear: number;
  status: string;
  vendorName: string;
  responses: Response[];
  totalQuestions: number;
  answeredQuestions: number;
}

// ─── Individual question input ─────────────────────────────────────────────────

function QuestionInput({
  response,
  onSave,
  saving,
}: {
  response: Response;
  onSave: (key: string, data: Partial<Response>) => Promise<void>;
  saving: boolean;
}) {
  const [localValue, setLocalValue] = useState<unknown>(
    response.answerBoolean !== null
      ? response.answerBoolean
      : response.answerNumeric !== null
      ? response.answerNumeric
      : response.answerOptions.length > 0
      ? response.answerOptions
      : response.answerText ?? '',
  );

  const handleBlur = async () => {
    const data: Partial<Response> = {};
    if (response.questionType === 'boolean') {
      data.answerBoolean = localValue as boolean;
    } else if (response.questionType === 'numeric') {
      data.answerNumeric = localValue !== '' ? Number(localValue) : null;
    } else if (response.questionType === 'multiselect') {
      data.answerOptions = localValue as string[];
    } else if (response.questionType === 'select') {
      data.answerOptions = [localValue as string];
    } else {
      data.answerText = localValue as string;
    }
    await onSave(response.questionKey, data);
  };

  if (response.questionType === 'boolean') {
    return (
      <div className="flex gap-4">
        {(['yes', 'no'] as const).map((opt) => (
          <label key={opt} className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name={response.questionKey}
              checked={localValue === (opt === 'yes')}
              onChange={() => {
                const val = opt === 'yes';
                setLocalValue(val);
                void onSave(response.questionKey, { answerBoolean: val });
              }}
              className="h-4 w-4 accent-primary"
            />
            <span className="text-sm capitalize">{opt}</span>
          </label>
        ))}
      </div>
    );
  }

  if (response.questionType === 'numeric') {
    return (
      <input
        type="number"
        step="any"
        value={localValue as number | ''}
        onChange={(e) => setLocalValue(e.target.value)}
        onBlur={handleBlur}
        disabled={saving}
        placeholder="Enter a number"
        className="w-48 rounded-md border border-input bg-background px-3 py-1.5 text-sm shadow-xs focus:outline-none focus:ring-1 focus:ring-ring"
      />
    );
  }

  if (response.questionType === 'select' || response.questionType === 'multiselect') {
    const options = getOptionsForQuestion(response.questionKey);
    const selectedSet = new Set(
      response.questionType === 'multiselect'
        ? (localValue as string[])
        : [(localValue as string) ?? ''],
    );

    return (
      <div className="flex flex-col gap-1.5">
        {options.map((opt) => (
          <label key={opt} className="flex items-start gap-2 cursor-pointer">
            <input
              type={response.questionType === 'multiselect' ? 'checkbox' : 'radio'}
              name={response.questionKey}
              checked={selectedSet.has(opt)}
              onChange={() => {
                if (response.questionType === 'multiselect') {
                  const next = new Set(selectedSet);
                  if (next.has(opt)) next.delete(opt);
                  else next.add(opt);
                  const arr = [...next];
                  setLocalValue(arr);
                  void onSave(response.questionKey, { answerOptions: arr });
                } else {
                  setLocalValue(opt);
                  void onSave(response.questionKey, { answerOptions: [opt] });
                }
              }}
              className="mt-0.5 h-4 w-4 accent-primary shrink-0"
            />
            <span className="text-sm">{opt}</span>
          </label>
        ))}
      </div>
    );
  }

  // text / date / upload fallback
  return (
    <textarea
      value={localValue as string}
      onChange={(e) => setLocalValue(e.target.value)}
      onBlur={handleBlur}
      disabled={saving}
      rows={3}
      placeholder="Enter your answer"
      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus:outline-none focus:ring-1 focus:ring-ring resize-none"
    />
  );
}

// ─── Main form ─────────────────────────────────────────────────────────────────

export function CsrdQuestionnaireForm({
  token,
  data: initialData,
}: {
  token: string;
  data: QuestionnaireData;
}) {
  const [responses, setResponses] = useState<Response[]>(initialData.responses);
  const [savingKeys, setSavingKeys] = useState<Set<string>>(new Set());
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const answeredCount = responses.filter((r) => r.status !== 'not_answered').length;
  const completionPct =
    initialData.totalQuestions > 0
      ? Math.round((answeredCount / initialData.totalQuestions) * 100)
      : 0;

  const saveAnswer = useCallback(
    async (questionKey: string, data: Partial<Response>) => {
      setSavingKeys((prev) => new Set(prev).add(questionKey));
      try {
        await fetch(`${API_BASE}/v1/csrd-portal/${token}/responses/${questionKey}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        setResponses((prev) =>
          prev.map((r) =>
            r.questionKey === questionKey
              ? { ...r, ...data, status: 'answered' }
              : r,
          ),
        );
      } catch {
        toast.error('Failed to save answer. Please try again.');
      } finally {
        setSavingKeys((prev) => {
          const next = new Set(prev);
          next.delete(questionKey);
          return next;
        });
      }
    },
    [token],
  );

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/v1/csrd-portal/${token}/submit`, {
        method: 'PATCH',
      });
      if (!res.ok) throw new Error('Submission failed');
      setSubmitted(true);
    } catch {
      toast.error('Submission failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-16 text-center">
        <div className="text-4xl mb-4">✓</div>
        <h2 className="text-xl font-semibold mb-2">Questionnaire submitted</h2>
        <p className="text-muted-foreground">
          Thank you. Your responses have been recorded. The requesting company will review them
          shortly.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-8 space-y-6">
      {/* Legal notice */}
      <div className="rounded-lg border bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
        <strong className="text-foreground">Why are we asking?</strong> This questionnaire
        collects sustainability data required under EU CSRD/ESRS regulations. Your responses
        are used solely for supply chain due diligence and will not be shared publicly. All
        data is stored on EU servers (Hetzner Germany).
      </div>

      {/* Questions */}
      {responses.map((response, i) => (
        <div
          key={response.questionKey}
          className={`rounded-lg border bg-card p-5 space-y-3 ${
            response.status !== 'not_answered' ? 'border-l-4 border-l-primary' : ''
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 flex-1">
              <p className="text-sm font-medium leading-snug">
                <span className="text-muted-foreground mr-2">{i + 1}.</span>
                {response.questionText}
              </p>
              {response.esrsRef && (
                <p className="text-xs text-muted-foreground font-mono">{response.esrsRef}</p>
              )}
            </div>
            {response.status !== 'not_answered' && (
              <span className="text-xs text-primary shrink-0 pt-0.5">✓ Saved</span>
            )}
          </div>

          <QuestionInput
            response={response}
            onSave={saveAnswer}
            saving={savingKeys.has(response.questionKey)}
          />
        </div>
      ))}

      {/* Submit */}
      <div className="pt-4 pb-12">
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm text-muted-foreground">
            {answeredCount} of {initialData.totalQuestions} questions answered ({completionPct}%)
          </p>
        </div>
        <button
          onClick={handleSubmit}
          disabled={submitting || answeredCount === 0}
          className="w-full rounded-lg bg-primary text-primary-foreground font-medium py-2.5 text-sm transition-opacity hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {submitting ? 'Submitting…' : 'Submit questionnaire'}
        </button>
        <p className="text-xs text-center text-muted-foreground mt-2">
          You can submit with partial answers. The requesting company may follow up on missing
          data.
        </p>
      </div>
    </div>
  );
}

// ─── Static options lookup ─────────────────────────────────────────────────────
// Template options are static — we embed them here to avoid API calls from the portal.

function getOptionsForQuestion(questionKey: string): string[] {
  const OPTIONS: Record<string, string[]> = {
    E1_ghg_scope3_calculation_method: [
      'Spend-based (EEIO)',
      'Average activity data (DEFRA / EPA / ADEME factors)',
      'Supplier-specific primary data',
      'Hybrid (mix of methods)',
      'Not calculated',
    ],
    E1_1_sbti_status: [
      'Targets validated by SBTi',
      'Committed to SBTi (targets in development)',
      'Exploring SBTi alignment',
      'Not pursuing SBTi',
    ],
    E1_6_scope3_material_categories: [
      'Cat. 1 — Purchased goods and services',
      'Cat. 2 — Capital goods',
      'Cat. 3 — Fuel and energy-related activities',
      'Cat. 4 — Upstream transport',
      'Cat. 5 — Waste',
      'Cat. 6 — Business travel',
      'Cat. 7 — Employee commuting',
      'Cat. 8 — Upstream leased assets',
      'Cat. 9 — Downstream transport',
      'Cat. 10 — Processing of sold products',
      'Cat. 11 — Use of sold products',
      'Cat. 12 — End-of-life treatment',
      'Cat. 13 — Downstream leased assets',
      'Cat. 14 — Franchises',
      'Cat. 15 — Investments',
      'None identified as material',
    ],
    E1_2_climate_policy_scope: [
      'Scope 1 emissions reduction',
      'Scope 2 emissions reduction (electricity procurement)',
      'Scope 3 emissions reduction',
      'Climate risk management',
      'Carbon offsetting / removals',
      'Supplier climate requirements',
      'Employee travel and commuting',
    ],
    E1_3_key_climate_actions: [
      'Switching to renewable electricity (PPA / RECs)',
      'On-site renewable energy generation',
      'Building energy efficiency upgrades',
      'Electrification of vehicle fleet',
      'Process efficiency improvements',
      'Supplier engagement programme',
      'Carbon offsets / voluntary carbon credits',
      'Product redesign / circular economy',
      'Employee behaviour change programmes',
    ],
    E1_9_physical_risk_exposure: [
      'Extreme heat / heatwaves',
      'Flooding (river, coastal, surface water)',
      'Water stress / drought',
      'Extreme cold / frost',
      'High winds / hurricanes',
      'Wildfires',
      'Sea level rise',
      'Permafrost thaw',
      'None identified as material',
    ],
    E1_9_transition_risk_exposure: [
      'Carbon pricing / EU ETS exposure',
      'New emission regulations',
      'Energy cost increases',
      'Stranded assets risk',
      'Customer demand shift to low-carbon products',
      'Reputational risk from emissions',
      'Supply chain disruption from climate policies',
      'None identified as material',
    ],
    E1_material_climate_risks: [
      'Physical risk — extreme weather events',
      'Physical risk — sea level rise / flooding',
      'Physical risk — water stress / drought',
      'Transition risk — carbon pricing / taxes',
      'Transition risk — regulatory changes',
      'Transition risk — technology disruption',
      'Transition risk — market / customer preferences',
      'None identified',
    ],
  };
  return OPTIONS[questionKey] ?? [];
}
