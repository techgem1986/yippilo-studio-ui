import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { snapshot } from '@/api/client';
import { buildEmptyDatabase } from '@/data/seed';
import { renderWithApp } from '@/test/app-context-stub';
import { DashboardScreen } from './dashboard';

describe('DashboardScreen', () => {
  it('shows a first-run panel with one clear next step for an empty studio (FLOW-002)', () => {
    const user = { ...snapshot().user, displayName: 'Priya Sharma' };
    const db = buildEmptyDatabase(user);

    renderWithApp(
      <MemoryRouter>
        <DashboardScreen />
      </MemoryRouter>,
      { db },
    );

    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /welcome, Priya Sharma/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Start here' })).toBeInTheDocument();

    // Exactly one primary action, pointing at the first incomplete step.
    const primaries = document.querySelectorAll('a.bg-primary-strong, a[class*="bg-primary-strong"]');
    expect(primaries).toHaveLength(1);
    expect(primaries[0]).toHaveAttribute('href', '/providers');

    // No demo data leaks into a brand-new studio.
    expect(screen.queryByText(/Welcome back/)).not.toBeInTheDocument();
    expect(screen.queryByText('USB-C cables that quietly throttle your laptop')).not.toBeInTheDocument();
  });

  it('does not show fabricated KPI deltas (COPY-006)', () => {
    renderWithApp(
      <MemoryRouter>
        <DashboardScreen />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /Welcome back/ })).toBeInTheDocument();
    expect(screen.queryByText('+12%')).not.toBeInTheDocument();
    expect(screen.queryByText('+8%')).not.toBeInTheDocument();
    expect(screen.queryByText('+18%')).not.toBeInTheDocument();
  });

  it('labels every shown delta with its comparison window', () => {
    vi.useFakeTimers();
    try {
      renderWithApp(
        <MemoryRouter>
          <DashboardScreen />
        </MemoryRouter>,
      );
      // Deltas may be absent when there is no comparable history; when present they must be labelled.
      const badges = screen.queryAllByText(/^[+−]\d+%$/);
      if (badges.length > 0) {
        expect(screen.getAllByText(/vs previous \d+ days/).length).toBeGreaterThanOrEqual(badges.length);
      }
    } finally {
      vi.useRealTimers();
    }
  });
});
