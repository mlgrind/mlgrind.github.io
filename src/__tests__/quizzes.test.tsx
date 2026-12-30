import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { execFileSync } from 'node:child_process';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import Quiz from '../components/Quiz/Quiz';
import FlashCardsPage from '../pages/FlashCardsPage';
import { flashCards } from '../data/flashcards';
import { quizzes, RAISES } from '../data/quizzes';
import { sections } from '../data/sections';
import { getFlashCardProgress, resetFlashCardStore } from '../hooks/useFlashCards';
import { HelmetProvider } from 'react-helmet-async';
import { findPython, SHIM_DIR } from './nativePython';

const all = Object.entries(quizzes).flatMap(([sectionId, qs]) => qs.map(q => ({ sectionId, ...q })));
const python = findPython();

describe('quiz data', () => {
  it('has 5 valid questions per quiz, each tied to a card of its section', () => {
    expect(new Set(all.map(q => q.id)).size).toBe(all.length);
    for (const [sectionId, qs] of Object.entries(quizzes)) {
      expect(sections.some(s => s.id === sectionId), sectionId).toBe(true);
      expect(qs).toHaveLength(5);
      // Answers must not sit in one predictable position.
      expect(new Set(qs.map(q => q.answer)).size, sectionId).toBeGreaterThanOrEqual(3);
    }
    for (const q of all) {
      expect(q.options, q.id).toHaveLength(4);
      expect(new Set(q.options).size, q.id).toBe(4);
      expect(q.options[q.answer], q.id).toBeDefined();
      expect(flashCards.find(c => c.id === q.cardId)?.sectionId, q.id).toBe(q.sectionId);
      for (const text of [q.prompt, q.explanation]) expect(text.split('`').length % 2, q.id).toBe(1);
    }
  });

  it.skipIf(!python)('marks as correct what the code really prints', () => {
    for (const q of all.filter(q => q.prints)) {
      const program = `
import sys
sys.dont_write_bytecode = True
sys.path.insert(0, ${JSON.stringify(SHIM_DIR)})
import numpy as np
if not ${process.env.REAL_TORCH ? 'True' : 'False'}:
    import torch_shim
    torch_shim.install()
import torch
try:
    exec(${JSON.stringify(q.code)})
except Exception:
    print(${JSON.stringify(RAISES)})
`;
      const out = execFileSync(process.env.REAL_TORCH || python!, ['-c', program], { encoding: 'utf8' }).trim();
      expect(out, q.id).toBe(q.options[q.answer]);
    }
  }, 60_000);
});

describe('Quiz', () => {
  const questions = quizzes['numpy-fundamentals'];
  const mount = () =>
    render(
      <MemoryRouter>
        <Quiz sectionId="numpy-fundamentals" questions={questions} />
      </MemoryRouter>,
    );
  const pick = (i: number, option: number) =>
    fireEvent.click(screen.getByRole('button', { name: q => q.startsWith(questions[i].options[option]) }));
  const play = (wrong: number[]) => {
    questions.forEach((q, i) => {
      pick(i, wrong.includes(i) ? (q.answer + 1) % 4 : q.answer);
      fireEvent.click(screen.getByRole('button', { name: /Next question|See result/ }));
    });
  };

  beforeEach(() => {
    localStorage.clear();
    resetFlashCardStore();
  });
  afterEach(cleanup);

  it('scores the run and makes only the missed cards due', () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Start quiz' }));
    play([1, 4]);
    expect(screen.getByText('You got 3 of 5')).toBeInTheDocument();
    const progress = getFlashCardProgress();
    expect(Object.keys(progress).sort()).toEqual([questions[1].cardId, questions[4].cardId].sort());
    for (const p of Object.values(progress)) expect(p.nextReview <= new Date().toISOString()).toBe(true);
    expect(screen.getByRole('link', { name: 'Review flash cards' })).toHaveAttribute('href', '/flashcards?section=numpy-fundamentals');
  });

  it('counts the first answer only, and keeps the best score across retakes', () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Start quiz' }));
    pick(0, (questions[0].answer + 1) % 4);
    pick(0, questions[0].answer);
    expect(screen.getByText('Not quite.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next question' }));
    questions.slice(1).forEach((q, i) => {
      pick(i + 1, q.answer);
      fireEvent.click(screen.getByRole('button', { name: /Next question|See result/ }));
    });
    expect(screen.getByText('You got 4 of 5')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retake quiz' }));
    play([0, 1, 2]);
    cleanup();
    mount();
    expect(screen.getByText('Best: 4/5')).toBeInTheDocument();
  });

  it('opens the flash cards on the chapter with missed cards first', () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Start quiz' }));
    play([4]);
    cleanup();
    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={['/flashcards?section=numpy-fundamentals']}>
          <FlashCardsPage />
        </MemoryRouter>
      </HelmetProvider>,
    );
    const card = flashCards.find(c => c.id === questions[4].cardId)!;
    expect(screen.getByText(card.question)).toBeInTheDocument();
  });
});
