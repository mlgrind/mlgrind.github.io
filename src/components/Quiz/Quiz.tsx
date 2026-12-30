import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { QuizQuestion } from '../../data/quizzes';
import { flashCards } from '../../data/flashcards';
import { getProblemById } from '../../data/problems';
import { problemHref } from '../../data/learningPaths';
import { useFlashCards } from '../../hooks/useFlashCards';
import { readStorage, writeStorage } from '../../lib/storage';
import { track } from '../../lib/analytics';

const bestKey = (sectionId: string) => `ml-grind-quiz-best-${sectionId}`;

function readBest(sectionId: string, total: number): number | null {
  const raw = readStorage(bestKey(sectionId));
  const value = raw === null ? NaN : Number(raw);
  return Number.isInteger(value) && value >= 0 && value <= total ? value : null;
}

/** Plain text with `inline code`. */
function Text({ children }: { children: string }) {
  return (
    <>
      {children.split('`').map((part, i) =>
        i % 2 ? (
          <code key={i} className="bg-gray-100 dark:bg-dark-600 px-1.5 py-0.5 rounded text-primary-600 dark:text-primary-300 text-[0.9em] break-words">
            {part}
          </code>
        ) : (
          part
        ),
      )}
    </>
  );
}

const primaryButton =
  'px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-dark-800';

interface Props {
  sectionId: string;
  questions: QuizQuestion[];
}

/** End-of-chapter quiz. Wrong answers make the matching flash card due now. */
export default function Quiz({ sectionId, questions }: Props) {
  const { flagCard } = useFlashCards();
  const total = questions.length;
  const [best, setBest] = useState(() => readBest(sectionId, total));
  // -1: not started; total: finished.
  const [index, setIndex] = useState(-1);
  const [picks, setPicks] = useState<number[]>([]);
  const focusRef = useRef<HTMLHeadingElement>(null);

  // The button that was clicked is gone after a step, so move focus along.
  useEffect(() => {
    if (index >= 0) focusRef.current?.focus();
  }, [index]);

  const start = () => {
    setPicks([]);
    setIndex(0);
  };

  const choose = (option: number) => {
    if (picks.length > index) return;
    const question = questions[index];
    if (option !== question.answer) flagCard(question.cardId);
    setPicks([...picks, option]);
  };

  const next = () => {
    if (index + 1 === total) {
      const score = questions.filter((q, i) => picks[i] === q.answer).length;
      if (best === null || score > best) {
        setBest(score);
        writeStorage(bestKey(sectionId), String(score));
      }
      track('quiz_completed', { section_id: sectionId, score });
    }
    setIndex(index + 1);
  };

  const headingClass = 'text-base font-medium text-gray-900 dark:text-dark-100 focus:outline-none';
  let body;

  if (index < 0) {
    body = (
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-gray-600 dark:text-dark-200">
          {total} short questions. Anything you miss goes to your flash cards.
          {best !== null && <span className="ml-2 font-mono text-xs">Best: {best}/{total}</span>}
        </p>
        <button type="button" onClick={start} className={primaryButton}>
          {best === null ? 'Start quiz' : 'Retake quiz'}
        </button>
      </div>
    );
  } else if (index < total) {
    const question = questions[index];
    const pick: number | undefined = picks[index];
    const answered = pick !== undefined;
    body = (
      <div>
        <p className="text-xs font-mono text-gray-500 dark:text-dark-200 mb-2">Question {index + 1} of {total}</p>
        <h3 ref={focusRef} tabIndex={-1} className={headingClass}>
          <Text>{question.prompt}</Text>
        </h3>
        {question.code && (
          <pre className="bg-gray-100 dark:bg-dark-900 rounded-lg p-4 overflow-x-auto mt-3 text-sm text-gray-800 dark:text-dark-100">
            <code>{question.code}</code>
          </pre>
        )}
        <div className="mt-4 space-y-2">
          {question.options.map((option, i) => {
            const correct = answered && i === question.answer;
            const wrong = answered && i === pick && !correct;
            return (
              <button
                key={option}
                type="button"
                onClick={() => choose(i)}
                aria-disabled={answered}
                className={`w-full flex items-center justify-between gap-3 text-left rounded-lg border px-4 py-2.5 text-sm font-mono break-words transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 text-gray-800 dark:text-dark-100 ${
                  correct
                    ? 'border-green-500 bg-green-50 dark:bg-green-900/20'
                    : wrong
                    ? 'border-red-500 bg-red-50 dark:bg-red-900/20'
                    : answered
                    ? 'border-gray-200 dark:border-dark-500 cursor-default'
                    : 'border-gray-200 dark:border-dark-500 hover:border-primary-400 dark:hover:border-primary-500/50'
                }`}
              >
                <span className="min-w-0">{option}</span>
                {correct && <span className="shrink-0 font-sans text-xs text-green-700 dark:text-green-400">✓ Correct</span>}
                {wrong && <span className="shrink-0 font-sans text-xs text-red-700 dark:text-red-400">✗ Your answer</span>}
              </button>
            );
          })}
        </div>
        <div aria-live="polite">
          {answered && (
            <p className="mt-4 text-sm text-gray-600 dark:text-dark-200 leading-relaxed">
              <strong className="text-gray-900 dark:text-dark-100">{pick === question.answer ? 'Correct. ' : 'Not quite. '}</strong>
              <Text>{question.explanation}</Text>
              {pick !== question.answer && ' Added to your flash cards.'}
            </p>
          )}
        </div>
        {answered && (
          <button type="button" onClick={next} className={`${primaryButton} mt-4`}>
            {index + 1 === total ? 'See result' : 'Next question'}
          </button>
        )}
      </div>
    );
  } else {
    const missed = questions.filter((q, i) => picks[i] !== q.answer);
    body = (
      <div>
        <h3 ref={focusRef} tabIndex={-1} className={headingClass}>
          You got {total - missed.length} of {total}
        </h3>
        {missed.length > 0 && (
          <>
            <p className="mt-2 text-sm text-gray-600 dark:text-dark-200">
              These are now in your flash cards. You can also practise them:
            </p>
            <ul className="mt-3 space-y-2 list-disc pl-5 text-sm text-gray-600 dark:text-dark-200">
              {missed.map(q => {
                const card = flashCards.find(c => c.id === q.cardId);
                const problem = card?.problemIds?.[0] ? getProblemById(card.problemIds[0]) : undefined;
                return (
                  <li key={q.id}>
                    {card?.question}
                    {problem && (
                      <>
                        {' '}
                        <Link to={problemHref(problem.id)} className="text-primary-600 dark:text-primary-300 hover:underline">
                          Practise: {problem.title}
                        </Link>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-4">
          {missed.length > 0 && (
            <Link to={`/flashcards?section=${sectionId}`} className={primaryButton}>
              Review flash cards
            </Link>
          )}
          <button type="button" onClick={start} className="text-sm font-medium text-primary-600 dark:text-primary-300 hover:underline">
            Retake quiz
          </button>
        </div>
      </div>
    );
  }

  return (
    <section aria-labelledby="chapter-quiz" className="mt-8">
      <h2 id="chapter-quiz" className="text-lg font-semibold text-gray-900 dark:text-dark-100 mb-4">Chapter quiz</h2>
      <div className="bg-white dark:bg-dark-800 rounded-xl p-6 border border-gray-200 dark:border-dark-500">{body}</div>
    </section>
  );
}
