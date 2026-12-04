import { getTranslations } from 'next-intl/server';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'https://api.matproof.com';

interface QuestionnaireData {
  id: string;
  questionnaireType: string;
  reportingYear: number;
  status: string;
  dueDate: string | null;
  vendorName: string;
  responses: Response[];
  totalQuestions: number;
  answeredQuestions: number;
}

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

async function getQuestionnaire(token: string): Promise<QuestionnaireData | null> {
  try {
    const res = await fetch(`${API_BASE}/v1/csrd-portal/${encodeURIComponent(token)}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

const TYPE_LABELS: Record<string, string> = {
  tier1_screening: 'ESG Pre-Screening',
  vsme_basic: 'VSME Basic Sustainability Questionnaire (B1–B11)',
  full_due_diligence: 'Full ESG Due Diligence',
  climate_specific: 'Climate & GHG Emissions Assessment',
};

export default async function CsrdPortalPage({
  params,
}: {
  params: Promise<{ token: string; locale: string }>;
}) {
  const { token } = await params;
  const data = await getQuestionnaire(token);

  if (!data) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-6">
        <div className="text-center space-y-3 max-w-sm">
          <h1 className="text-2xl font-bold">Questionnaire not found</h1>
          <p className="text-muted-foreground">
            This link is invalid or has expired. Please contact the company that sent it to you.
          </p>
        </div>
      </div>
    );
  }

  const isSubmitted = data.status === 'submitted' || data.status === 'reviewed';
  const isOverdue =
    data.dueDate && new Date(data.dueDate) < new Date() && !isSubmitted;

  return (
    <div className="min-h-dvh bg-background">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="max-w-2xl mx-auto px-6 py-6">
          <p className="text-sm text-muted-foreground mb-1">
            Sustainability Questionnaire for{' '}
            <span className="font-medium text-foreground">{data.vendorName}</span>
          </p>
          <h1 className="text-xl font-semibold">
            {TYPE_LABELS[data.questionnaireType] ?? data.questionnaireType}
          </h1>
          <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground flex-wrap">
            <span>Reporting year: FY{data.reportingYear}</span>
            {data.dueDate && (
              <span className={isOverdue ? 'text-destructive font-medium' : ''}>
                Due: {new Date(data.dueDate).toLocaleDateString()}
                {isOverdue && ' (overdue)'}
              </span>
            )}
            <span>
              {data.answeredQuestions} / {data.totalQuestions} answered
            </span>
          </div>

          {/* Progress bar */}
          <div className="mt-3 h-1.5 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{
                width: `${data.totalQuestions > 0 ? Math.round((data.answeredQuestions / data.totalQuestions) * 100) : 0}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Submitted state */}
      {isSubmitted ? (
        <div className="max-w-2xl mx-auto px-6 py-16 text-center">
          <div className="text-4xl mb-4">✓</div>
          <h2 className="text-xl font-semibold mb-2">Questionnaire submitted</h2>
          <p className="text-muted-foreground">
            Thank you. Your responses have been recorded. The requesting company will review them
            shortly.
          </p>
        </div>
      ) : (
        <CsrdQuestionnaireForm token={token} data={data} />
      )}
    </div>
  );
}

// Client component imported below
import { CsrdQuestionnaireForm } from './CsrdQuestionnaireForm';
