import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { SaveToProject } from './SaveToProject';
import { AnalyzeResponse } from '@/lib/types';

vi.mock('@/lib/auth', () => ({
  hasStoredSession: vi.fn(() => false),
}));

vi.mock('@/lib/projects', () => ({
  listProjects: vi.fn(),
  createProject: vi.fn(),
  saveAnalysis: vi.fn(),
}));

const MOCK_RESPONSE: AnalyzeResponse = {
  points: [],
  slots: [],
  completeness: {
    score: 13.0,
    confirmed_blockers: 1,
    total_blockers: 4,
    confirmed_scope: 1,
    total_scope: 3,
    confirmed_deadline: 0,
    total_deadline: 1,
    confirmed_style: 0,
    total_style: 1,
    confirmed_content: 0,
    total_content: 2,
    confirmed_budget: 0,
    total_budget: 1,
  },
  brief: [],
  checklist: [],
  questions: [],
  lexicon_flags: [],
  audit_id: 'audit-test',
};

describe('SaveToProject', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('prompts unauthenticated users to sign in instead of showing the create form', () => {
    render(
      <SaveToProject
        requestText="Build a modern website quickly."
        requestType="website"
        response={MOCK_RESPONSE}
        brief={[]}
        checklist={[]}
        questions={[]}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Save to project/i }));

    expect(screen.getByText(/Sign in with a magic link or OAuth/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Sign in to save/i })).toHaveAttribute('href', '/login');
    expect(screen.queryByRole('button', { name: /Create and save/i })).not.toBeInTheDocument();
  });
});
