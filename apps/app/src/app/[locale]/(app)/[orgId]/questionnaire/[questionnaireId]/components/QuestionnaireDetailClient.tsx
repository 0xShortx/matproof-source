'use client';

import { useEffect, useRef } from 'react';
import { QuestionnaireView } from '../../components/QuestionnaireView';
import { useQuestionnaireDetail } from '../../hooks/useQuestionnaireDetail';

interface QuestionnaireDetailClientProps {
  questionnaireId: string;
  organizationId: string;
  initialQuestions: Array<{
    id: string;
    question: string;
    answer: string | null;
    status: 'untouched' | 'generated' | 'manual';
    questionIndex: number;
    sources: any;
  }>;
  filename: string;
  /** Start "Auto Fill All" once on open (sample questionnaire, first visit). */
  autoFillOnOpen?: boolean;
}

export function QuestionnaireDetailClient({
  questionnaireId,
  organizationId,
  initialQuestions,
  filename,
  autoFillOnOpen = false,
}: QuestionnaireDetailClientProps) {
  const {
    results,
    searchQuery,
    setSearchQuery,
    editingIndex,
    editingAnswer,
    setEditingAnswer,
    expandedSources,
    questionStatuses,
    answeringQuestionIndex,
    answerQueue,
    hasClickedAutoAnswer,
    isLoading,
    isAutoAnswering,
    isExporting,
    isSaving,
    savingIndex,
    filteredResults,
    answeredCount,
    totalCount,
    progressPercentage,
    handleAutoAnswer,
    handleAnswerSingleQuestion,
    handleEditAnswer,
    handleSaveAnswer,
    handleCancelEdit,
    handleExport,
    handleToggleSource,
  } = useQuestionnaireDetail({
    questionnaireId,
    organizationId,
    initialQuestions,
  });

  // Same code path as the "Auto Fill All" button, run at most once:
  // the ref covers re-renders, sessionStorage covers a refresh before the
  // first answer is saved, and the ?autofill param is removed from the URL.
  const autoFillStartedRef = useRef(false);
  useEffect(() => {
    if (!autoFillOnOpen || autoFillStartedRef.current) return;
    autoFillStartedRef.current = true;

    const url = new URL(window.location.href);
    if (url.searchParams.has('autofill')) {
      url.searchParams.delete('autofill');
      window.history.replaceState(window.history.state, '', url.toString());
    }

    const storageKey = `matproof:sample-autofill:${questionnaireId}`;
    try {
      if (window.sessionStorage.getItem(storageKey)) return;
      window.sessionStorage.setItem(storageKey, '1');
    } catch {
      // Storage blocked: the ref and the URL cleanup still guard the run.
    }

    handleAutoAnswer();
    // handleAutoAnswer is recreated each render; run only on the first open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoFillOnOpen, questionnaireId]);

  return (
    <QuestionnaireView
      orgId={organizationId}
      results={results.map((r, index) => ({
        question: r.question,
        answer: r.answer,
        sources: r.sources,
        failedToGenerate: r.failedToGenerate ?? false,
        status: r.status ?? 'untouched',
        _originalIndex: r.originalIndex ?? index,
      }))}
      filteredResults={filteredResults?.map((r, index) => ({
        question: r.question,
        answer: r.answer,
        sources: r.sources,
        failedToGenerate: r.failedToGenerate ?? false,
        status: r.status ?? 'untouched',
        _originalIndex: r.originalIndex ?? index,
      }))}
      searchQuery={searchQuery}
      setSearchQuery={setSearchQuery}
      editingIndex={editingIndex}
      editingAnswer={editingAnswer}
      setEditingAnswer={setEditingAnswer}
      expandedSources={expandedSources}
      questionStatuses={questionStatuses as Map<number, 'pending' | 'processing' | 'completed'>}
      answeringQuestionIndex={answeringQuestionIndex}
      answerQueue={answerQueue}
      hasClickedAutoAnswer={hasClickedAutoAnswer}
      isLoading={isLoading}
      isAutoAnswering={isAutoAnswering}
      isExporting={isExporting}
      isSaving={isSaving}
      savingIndex={savingIndex}
      totalCount={totalCount}
      answeredCount={answeredCount}
      progressPercentage={progressPercentage}
      onAutoAnswer={handleAutoAnswer}
      onAnswerSingleQuestion={handleAnswerSingleQuestion}
      onEditAnswer={handleEditAnswer}
      onSaveAnswer={handleSaveAnswer}
      onCancelEdit={handleCancelEdit}
      onExport={handleExport}
      onToggleSource={handleToggleSource}
      filename={filename}
      description="Review and manage answers for this questionnaire"
    />
  );
}

