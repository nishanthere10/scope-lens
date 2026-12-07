import { render, screen, waitFor } from '@testing-library/react';
import { axe } from 'jest-axe';
import { ProjectList } from '@/components/ProjectList';
import { vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  listProjects: vi.fn(),
  createProject: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, replace: mocks.replace }),
}));

vi.mock('@/lib/auth', () => ({
  signOut: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/projects', () => ({
  listProjects: mocks.listProjects,
  createProject: mocks.createProject,
}));

const project = {
  id: 'p1',
  name: 'Acme rebrand',
  created_at: '2026-01-01T00:00:00+00:00',
  updated_at: '2026-02-01T00:00:00+00:00',
  analysis_count: 3,
  latest_version: 3,
};

describe('ProjectList accessibility', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listProjects.mockResolvedValue([project]);
  });

  test('has no accessibility violations', async () => {
    const { container } = render(<ProjectList />);
    await waitFor(() => expect(screen.getByText('Acme rebrand')).toBeInTheDocument());
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  test('has no accessibility violations with no projects', async () => {
    mocks.listProjects.mockResolvedValue([]);
    const { container } = render(<ProjectList />);
    await waitFor(() => expect(screen.getByText('No projects yet')).toBeInTheDocument());
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  test('has no accessibility violations when the list fails', async () => {
    mocks.listProjects.mockRejectedValue(new Error('Could not load your projects.'));
    const { container } = render(<ProjectList />);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Could not load your projects.'));
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  test('labels the search and the new project field', async () => {
    render(<ProjectList />);
    await waitFor(() => expect(mocks.listProjects).toHaveBeenCalled());
    expect(screen.getByLabelText('Search')).toHaveAttribute('type', 'search');
    expect(screen.getByLabelText('New project')).toHaveAttribute('type', 'text');
  });
});
