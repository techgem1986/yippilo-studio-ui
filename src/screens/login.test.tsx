import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithApp } from '@/test/app-context-stub';
import { LoginScreen } from './login';

describe('LoginScreen', () => {
  it('signs in with the pre-filled mock account', async () => {
    const user = userEvent.setup();
    const login = vi.fn(() => Promise.resolve());
    renderWithApp(<LoginScreen />, { login });

    expect(screen.getByLabelText('Email')).toHaveValue('admin@yippilo.local');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => expect(login).toHaveBeenCalledWith('admin@yippilo.local', 'yippilo'));
  });

  it('switches to the create-account form and back', async () => {
    const user = userEvent.setup();
    renderWithApp(<LoginScreen />, { apiMode: 'http' });

    await user.click(screen.getByRole('button', { name: /create an account/i }));
    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^sign in$/i }));
    expect(screen.getByRole('heading', { name: 'Sign in to your workspace' })).toBeInTheDocument();
  });

  it('uses creator copy on the signed-out screens (COPY-001)', () => {
    renderWithApp(<LoginScreen />);
    for (const term of [
      'FR-AUTH-003',
      'client-side',
      'BYOK',
      'ledger',
      'PostgreSQL',
      'RabbitMQ',
      'MinIO',
      'Requirements finalized',
      'Technical design',
      'secret storage',
    ]) {
      expect(document.body.textContent).not.toContain(term);
    }
  });
});
