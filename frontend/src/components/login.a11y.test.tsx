import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { axe } from 'jest-axe';
import { LoginPanel } from '@/components/LoginPanel';
import { vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  fetchProviders: vi.fn(),
  requestMagicLink: vi.fn(),
  verifyMagicLink: vi.fn(),
  replace: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace, push: vi.fn() }),
}));

vi.mock('@/lib/auth', () => ({
  DASHBOARD_PATH: '/app/dashboard',
  fetchProviders: mocks.fetchProviders,
  oauthStartUrl: (provider: string) => `http://localhost:8000/auth/oauth/${provider}`,
  requestMagicLink: mocks.requestMagicLink,
  verifyMagicLink: mocks.verifyMagicLink,
}));

const configured = { magic_link: true, oauth: { google: true, github: false } };

describe('LoginPanel accessibility', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchProviders.mockResolvedValue(configured);
  });

  test('has no accessibility violations', async () => {
    const { container } = render(<LoginPanel />);
    await waitFor(() => expect(screen.getByRole('button', { name: /Continue with Google/ })).toBeInTheDocument());
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  test('labels the email field', async () => {
    render(<LoginPanel />);
    const field = await screen.findByLabelText('Work email');
    expect(field).toHaveAttribute('type', 'email');
    expect(field).toBeRequired();
  });

  test('has no accessibility violations with no providers configured', async () => {
    mocks.fetchProviders.mockResolvedValue({ magic_link: false, oauth: {} });
    const { container } = render(<LoginPanel />);
    await waitFor(() => expect(screen.getByText(/No sign-in method is configured/)).toBeInTheDocument());
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  test('has no accessibility violations when a link was sent', async () => {
    mocks.requestMagicLink.mockResolvedValue({
      status: 'sent',
      expires_in: 900,
      debug_link: 'http://localhost:3000/login?token=abc',
    });
    const { container } = render(<LoginPanel />);
    const field = await screen.findByLabelText('Work email');
    fireEvent.change(field, { target: { value: 'owner@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /Email me a sign-in link/ }));

    expect(await screen.findByRole('status')).toHaveTextContent(/Check/);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  test('has no accessibility violations when the request failed', async () => {
    mocks.requestMagicLink.mockRejectedValue(new Error('Too many attempts. Try again in a minute.'));
    const { container } = render(<LoginPanel />);
    const field = await screen.findByLabelText('Work email');
    fireEvent.change(field, { target: { value: 'owner@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /Email me a sign-in link/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Too many attempts/);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
