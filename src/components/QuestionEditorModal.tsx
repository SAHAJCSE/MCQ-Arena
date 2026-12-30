import { useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import type { Question, QuestionOption, QuestionType } from '../types';

interface QuestionEditorModalProps {
  question: Question | null;
  onSave: (question: Question) => void;
  onClose: () => void;
}

export function QuestionEditorModal({
  question,
  onSave,
  onClose,
}: QuestionEditorModalProps) {
  const [questionText, setQuestionText] = useState(question?.questionText ?? '');
  const [questionType, setQuestionType] = useState<QuestionType>(
    question?.questionType ?? 'single'
  );
  const [options, setOptions] = useState<QuestionOption[]>(
    question && question.options.length > 0
      ? question.options
      : [
          { id: `opt_${Date.now()}_0`, text: '' },
          { id: `opt_${Date.now()}_1`, text: '' },
          { id: `opt_${Date.now()}_2`, text: '' },
          { id: `opt_${Date.now()}_3`, text: '' },
        ]
  );
  const [correctIds, setCorrectIds] = useState<string[]>(question?.correctOptionIds ?? []);
  const [explanation, setExplanation] = useState(question?.explanation ?? '');
  const [error, setError] = useState<string | null>(null);

  const handleTypeChange = (nextType: QuestionType) => {
    setQuestionType(nextType);
    if (nextType === 'boolean') {
      const tId = options[0]?.id ?? `opt_${Date.now()}_t`;
      const fId = options[1]?.id ?? `opt_${Date.now()}_f`;
      setOptions([
        { id: tId, text: 'True' },
        { id: fId, text: 'False' },
      ]);
      setCorrectIds((prev) => prev.filter((id) => id === tId || id === fId).slice(0, 1));
    } else if (nextType === 'single' && correctIds.length > 1) {
      setCorrectIds([correctIds[0]]);
    }
  };

  const toggleCorrect = (id: string) => {
    if (questionType === 'multiple') {
      setCorrectIds((prev) =>
        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
      );
    } else {
      setCorrectIds([id]);
    }
  };

  const handleAddOption = () => {
    if (options.length >= 8) return;
    setOptions((prev) => [...prev, { id: `opt_${Date.now()}_${prev.length}`, text: '' }]);
  };

  const handleRemoveOption = (id: string) => {
    if (options.length <= 2) return;
    setOptions((prev) => prev.filter((o) => o.id !== id));
    setCorrectIds((prev) => prev.filter((c) => c !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedQuestion = questionText.trim();
    const cleanOptions = options
      .map((o) => ({ ...o, text: o.text.trim() }))
      .filter((o) => o.text.length > 0);
    const validCorrectIds = correctIds.filter((id) =>
      cleanOptions.some((o) => o.id === id)
    );

    if (!trimmedQuestion) {
      setError('Enter the question text.');
      return;
    }
    if (cleanOptions.length < 2) {
      setError('Provide at least two non-empty answer options.');
      return;
    }
    if (validCorrectIds.length === 0) {
      setError('Mark at least one option as the correct answer.');
      return;
    }

    onSave({
      id: question?.id ?? `q_manual_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      questionNumber: question?.questionNumber,
      questionText: trimmedQuestion,
      options: cleanOptions,
      correctOptionIds: validCorrectIds,
      explanation: explanation.trim() || undefined,
      questionType,
      sourceDocumentId: question?.sourceDocumentId,
      sourcePage: question?.sourcePage,
      confidence: 1,
      verificationStatus: 'verified',
      reviewReason: undefined,
      duplicateOfId: undefined,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="question-editor-title"
      className="animate-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div className="animate-panel-in max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-xl border border-slate-200 bg-white p-6 sm:rounded-xl dark:border-zinc-800 dark:bg-[#14141A]">
        <div className="flex items-start justify-between gap-4">
          <h2
            id="question-editor-title"
            className="text-lg font-bold text-slate-900 dark:text-white"
          >
            {question ? 'Edit question' : 'Add question'}
          </h2>
          <button
            type="button"
            aria-label="Close question editor"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <span className="block text-xs font-medium text-slate-600 dark:text-zinc-400">
              Question type
            </span>
            <div className="mt-1.5 inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-zinc-700 dark:bg-[#0B0B0F]">
              {(
                [
                  { id: 'single', label: 'Single choice' },
                  { id: 'multiple', label: 'Multiple select' },
                  { id: 'boolean', label: 'True / False' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTypeChange(item.id)}
                  className={`min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                    questionType === item.id
                      ? 'bg-white text-[#7C3AED] border border-slate-200 dark:border-zinc-700 dark:bg-zinc-800 dark:text-[#C084FC]'
                      : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="editor-question-text"
              className="block text-xs font-medium text-slate-600 dark:text-zinc-400"
            >
              Question text
            </label>
            <textarea
              id="editor-question-text"
              rows={3}
              value={questionText}
              onChange={(e) => {
                setQuestionText(e.target.value);
                setError(null);
              }}
              placeholder="Write the full question..."
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder-slate-400 focus:border-[#7C3AED] focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-white dark:placeholder-zinc-500 dark:focus:border-[#A855F7]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-600 dark:text-zinc-400">
                Options (click letter to mark answer)
              </span>
              {questionType !== 'boolean' && options.length < 8 && (
                <button
                  type="button"
                  onClick={handleAddOption}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline dark:text-[#60A5FA]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add option
                </button>
              )}
            </div>

            <div className="mt-2 space-y-2">
              {options.map((opt, idx) => {
                const isSelected = correctIds.includes(opt.id);
                const letter = String.fromCharCode(65 + idx);
                return (
                  <div key={opt.id} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        toggleCorrect(opt.id);
                        setError(null);
                      }}
                      aria-label={`Mark option ${letter} as correct`}
                      aria-pressed={isSelected}
                      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-semibold transition-colors active:scale-[0.95] ${
                        isSelected
                          ? 'border-[#7C3AED] bg-[#7C3AED] text-white dark:border-[#A855F7] dark:bg-[#9333EA]'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-[#7C3AED] hover:text-[#7C3AED] dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-400 dark:hover:border-[#A855F7]'
                      }`}
                    >
                      {isSelected ? <Check className="h-4 w-4" /> : letter}
                    </button>

                    <input
                      type="text"
                      aria-label={`Option ${letter} text`}
                      value={opt.text}
                      readOnly={questionType === 'boolean'}
                      onChange={(e) => {
                        const val = e.target.value;
                        setOptions((prev) =>
                          prev.map((item) =>
                            item.id === opt.id ? { ...item, text: val } : item
                          )
                        );
                        setError(null);
                      }}
                      placeholder={`Option ${letter}`}
                      className="min-h-[40px] flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder-slate-400 focus:border-[#7C3AED] focus:bg-white focus:outline-none read-only:opacity-80 dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-white dark:placeholder-zinc-500"
                    />

                    {questionType !== 'boolean' && options.length > 2 && (
                      <button
                        type="button"
                        aria-label={`Remove option ${letter}`}
                        onClick={() => handleRemoveOption(opt.id)}
                        className="inline-flex h-10 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-white"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="editor-explanation"
              className="block text-xs font-medium text-slate-600 dark:text-zinc-400"
            >
              Explanation (shown only after submission)
            </label>
            <textarea
              id="editor-explanation"
              rows={2}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="Optional explanation..."
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder-slate-400 focus:border-[#7C3AED] focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-white dark:placeholder-zinc-500"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4 dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-[#7C3AED] px-4 text-sm font-semibold text-white hover:bg-[#6D28D9] dark:bg-[#9333EA] dark:hover:bg-[#7E22CE]"
            >
              Save &amp; verify
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
