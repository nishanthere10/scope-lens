import { render, screen, within } from '@testing-library/react';
import { axe } from 'jest-axe';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import Home from './page';

/**
 * The landing page is the first thing a visitor sees, so it carries the
 * product's promise. These tests guard the promise and the page's
 * accessibility - in particular that the copy stays true: no invented
 * testimonials, no invented prices, and no claim that the product has no
 * accounts or no saved history.
 */
describe('Landing page', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 200 })));
  });

  test('has no accessibility violations', async () => {
    const { container } = render(<Home />);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  }, 30_000);

  test('routes primary analyzer CTAs to /app without sign-in while keeping account links on /login', () => {
    render(<Home />);
    const hero = screen.getByRole('heading', { level: 1 }).closest('header');
    expect(hero).not.toBeNull();

    const openLinks = within(hero as HTMLElement).getAllByRole('link', { name: /Open analyzer/i });
    expect(openLinks).toHaveLength(2);
    for (const link of openLinks) {
      expect(link).toHaveAttribute('href', '/app');
    }

    const login = screen.getByRole('link', { name: /^Log in$/i });
    expect(login).toHaveAttribute('href', '/login');

    const projectsCta = screen.getByRole('link', { name: /Sign in to start a project/i });
    expect(projectsCta).toHaveAttribute('href', '/login');
  });

  test('states the save-and-revisit value proposition', () => {
    render(<Home />);
    expect(screen.getByText(/Projects that keep/i)).toBeInTheDocument();
    expect(screen.getByText(/Save it\. Come back to it\./i)).toBeInTheDocument();
    expect(screen.getByText(/Restore without erasing/i)).toBeInTheDocument();
  });

  test('gives a pricing hint without inventing a price', () => {
    render(<Home />);
    const pricing = screen.getByText(/Pricing\./i).closest("p");
    expect(pricing).not.toBeNull();
    expect(pricing?.textContent).toMatch(/free while it is in beta/i);
    // No currency amounts: the price is not decided yet.
    expect(pricing?.textContent).not.toMatch(/[$€£]\s?\d/);
  });

  test('does not claim the product has no login or no saved history', () => {
    render(<Home />);
    const footer = screen.getByRole("contentinfo");
    expect(footer.textContent).not.toMatch(/no login/i);
    expect(footer.textContent).not.toMatch(/no saved history/i);
    expect(footer.textContent).toMatch(/sign in to save projects/i);
  });
});
