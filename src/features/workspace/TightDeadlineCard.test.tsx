import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { SampleTask } from '../../data/sampleTasks';
import type { TightDeadline } from '../../data/tightDeadline';
import { TaskCreateModal } from './TaskCreateModal';
import { TightDeadlineCard } from './TightDeadlineCard';
import { WorkspaceLayout } from './WorkspaceLayout';

vi.mock('../auth', () => ({
  useAuth: () => ({ user: null, loading: false, signIn: vi.fn(), signOut: vi.fn() }),
}));

const REPORT: SampleTask = {
  id: 'report',
  title: 'Finish quarterly report',
  description: 'Time needed: 120 min',
  dueDate: '2026-11-17',
  dueTime: '13:30',
  state: 'active',
  category: 'work',
  createdAt: '2026-11-16T09:00:00Z',
};

const ALERT: TightDeadline = { task: REPORT, slotKey: 'key', level: 'short', neededMinutes: 120, freeMinutes: 90 };

beforeEach(() => localStorage.clear());

describe('TightDeadlineCard', () => {
  it('explains the shortfall and wires its actions', () => {
    const onOpenTask = vi.fn();
    const onMarkDone = vi.fn();
    const onDismiss = vi.fn();
    render(<TightDeadlineCard alert={ALERT} onOpenTask={onOpenTask} onMarkDone={onMarkDone} onDismiss={onDismiss} />);

    expect(screen.getByText('Not enough time')).toBeInTheDocument();
    expect(screen.getByText(/Needs 2h\. You have 1h 30m free/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open task' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mark done' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss tight deadline alert' }));
    expect(onOpenTask).toHaveBeenCalledWith(REPORT);
    expect(onMarkDone).toHaveBeenCalledWith(REPORT);
    expect(onDismiss).toHaveBeenCalledWith('key');
  });

  it('uses the milder label when the work still fits', () => {
    render(
      <TightDeadlineCard alert={{ ...ALERT, level: 'tight', freeMinutes: 130 }} onOpenTask={vi.fn()} onMarkDone={vi.fn()} onDismiss={vi.fn()} />,
    );
    expect(screen.getByText('Tight deadline')).toBeInTheDocument();
  });
});

describe('time needed in the create form', () => {
  it('saves the chosen time alongside the description', () => {
    const onCreateTask = vi.fn();
    render(<TaskCreateModal isOpen onClose={vi.fn()} onCreateTask={onCreateTask} />);
    fireEvent.change(screen.getByLabelText(/task title/i), { target: { value: 'Write the report' } });
    fireEvent.change(screen.getByLabelText(/description/i), { target: { value: 'Q4 numbers' } });
    fireEvent.click(screen.getByLabelText(/time needed/i));
    fireEvent.click(screen.getByRole('option', { name: '2h' }));
    fireEvent.click(screen.getByRole('button', { name: /^create task$/i }));
    expect(onCreateTask).toHaveBeenCalledWith(expect.objectContaining({ description: 'Q4 numbers · Time needed: 120 min' }));
  });
});

describe('tight deadline alert in the workspace', () => {
  const renderPreview = () =>
    render(
      <MemoryRouter initialEntries={['/preview']}>
        <Routes>
          <Route path="/preview/*" element={<WorkspaceLayout isPreview />} />
        </Routes>
      </MemoryRouter>,
    );

  it('pops up for a tight task and stays closed once dismissed', () => {
    localStorage.setItem('vido.previewTasks', JSON.stringify([REPORT]));
    renderPreview();
    expect(screen.getByRole('status', { name: 'Tight deadline alert' })).toHaveTextContent('Finish quarterly report');
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss tight deadline alert' }));
    expect(screen.queryByRole('status', { name: 'Tight deadline alert' })).not.toBeInTheDocument();
  });

  it('does not appear for the default sample tasks', () => {
    renderPreview();
    expect(screen.queryByRole('status', { name: 'Tight deadline alert' })).not.toBeInTheDocument();
  });
});
