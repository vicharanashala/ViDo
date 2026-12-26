import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { SampleTask } from '../../data/sampleTasks';
import { loadKeptSimilarTasks, saveKeptSimilarTasks } from '../../lib/keptSimilarTasks';
import { SimilarTasksCard } from './SimilarTasksCard';
import { WorkspaceLayout } from './WorkspaceLayout';

vi.mock('../auth', () => ({
  useAuth: () => ({ user: null, loading: false, signIn: vi.fn(), signOut: vi.fn() }),
}));

const first: SampleTask = {
  id: 'a',
  title: 'Renew passport',
  dueDate: '2026-11-17',
  dueTime: '23:59',
  state: 'active',
  category: 'personal',
  createdAt: '2026-11-16T09:00:00Z',
};
const second: SampleTask = { ...first, id: 'b', title: 'Passport renewal', dueDate: '2026-11-19' };

const queryAlert = () => screen.queryByRole('status', { name: 'Similar tasks alert' });

beforeEach(() => localStorage.clear());

describe('SimilarTasksCard', () => {
  it('opens either task or keeps both', () => {
    const onOpenTask = vi.fn();
    const onKeepBoth = vi.fn();
    render(<SimilarTasksCard pair={{ first, second, pairKey: 'key', score: 1 }} onOpenTask={onOpenTask} onKeepBoth={onKeepBoth} />);
    fireEvent.click(screen.getByRole('button', { name: /open similar task: passport renewal/i }));
    expect(onOpenTask).toHaveBeenCalledWith(second);
    fireEvent.click(screen.getByRole('button', { name: 'Keep both' }));
    expect(onKeepBoth).toHaveBeenCalledWith('key');
  });
});

describe('kept similar tasks storage', () => {
  it('round-trips keys and survives corrupt data', () => {
    saveKeptSimilarTasks('k', new Set(['one', 'two']));
    expect([...loadKeptSimilarTasks('k')]).toEqual(['one', 'two']);
    localStorage.setItem('k', '{bad');
    expect(loadKeptSimilarTasks('k').size).toBe(0);
  });
});

describe('similar tasks alert in the workspace', () => {
  const renderPreview = () =>
    render(
      <MemoryRouter initialEntries={['/preview']}>
        <Routes>
          <Route path="/preview/*" element={<WorkspaceLayout isPreview />} />
        </Routes>
      </MemoryRouter>,
    );

  it('pops up for similar tasks and remembers "Keep both" after a reload', () => {
    localStorage.setItem('vido.previewTasks', JSON.stringify([first, second]));
    const { unmount } = renderPreview();
    expect(queryAlert()).toHaveTextContent('Passport renewal');
    fireEvent.click(screen.getByRole('button', { name: 'Keep both' }));
    expect(queryAlert()).not.toBeInTheDocument();
    unmount();
    renderPreview();
    expect(queryAlert()).not.toBeInTheDocument();
  });

  it('does not appear for the default sample tasks', () => {
    renderPreview();
    expect(queryAlert()).not.toBeInTheDocument();
  });
});
