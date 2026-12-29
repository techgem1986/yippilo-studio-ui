import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { HttpApiError } from '@/api/http-client';
import { renderWithApp } from '@/test/app-context-stub';
import { SignupScreen } from './signup';

async function fillForm(user: ReturnType<typeof userEvent.setup>, values: { name: string; email: string; password: string; confirm: string }) {
  await user.type(screen.getByLabelText('Display name'), values.name);
  await user.type(screen.getByLabelText('Email'), values.email);
  await user.type(screen.getByLabelText('Password'), values.password);
  await user.type(screen.getByLabelText('Confirm password'), values.confirm);
}

describe('SignupScreen', () => {
  it('registers trimmed credentials through the store action', async () => {
    const user = userEvent.setup();
    const register = vi.fn(() => Promise.resolve());
    renderWithApp(<SignupScreen onSwitchToSignIn={vi.fn()} />, { register });

    await fillForm(user, {
      name: '  New Creator  ',
      email: '  new.creator@yippilo.local  ',
      password: 'long-enough-password',
      confirm: 'long-enough-password',
    });
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() =>
      expect(register).toHaveBeenCalledWith({
        email: 'new.creator@yippilo.local',
        password: 'long-enough-password',
        displayName: 'New Creator',
      }),
    );
  });

  it('blocks weak passwords and mismatched confirmation before calling the API', async () => {
    const user = userEvent.setup();
    const register = vi.fn(() => Promise.resolve());
    renderWithApp(<SignupScreen onSwitchToSignIn={vi.fn()} />, { register });

    await fillForm(user, { name: 'Creator', email: 'creator@yippilo.local', password: 'short', confirm: 'short' });
    await user.click(screen.getByRole('button', { name: /create account/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Password must be at least 10 characters.');

    await user.clear(screen.getByLabelText('Password'));
    await user.clear(screen.getByLabelText('Confirm password'));
    await user.type(screen.getByLabelText('Password'), 'long-enough-password');
    await user.type(screen.getByLabelText('Confirm password'), 'different-password');
    await user.click(screen.getByRole('button', { name: /create account/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Both passwords must be the same.');

    await user.clear(screen.getByLabelText('Email'));
    await user.type(screen.getByLabelText('Email'), 'not-an-email');
    await user.click(screen.getByRole('button', { name: /create account/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid email address.');

    expect(register).not.toHaveBeenCalled();
  });

  it('surfaces the backend problem when registration is disabled', async () => {
    const user = userEvent.setup();
    const register = vi.fn(() =>
      Promise.reject(
        new HttpApiError({
          status: 403,
          code: 'REGISTRATION_DISABLED',
          requestId: 'req-9',
          message: 'Self-registration is disabled. Ask a workspace administrator for an invitation.',
        }),
      ),
    );
    renderWithApp(<SignupScreen onSwitchToSignIn={vi.fn()} />, { register, apiMode: 'http' });

    expect(screen.getByText(/YIPPILO_ALLOW_REGISTRATION=true/)).toBeInTheDocument();
    await fillForm(user, {
      name: 'Creator',
      email: 'creator@yippilo.local',
      password: 'long-enough-password',
      confirm: 'long-enough-password',
    });
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Self-registration is disabled. Ask a workspace administrator for an invitation. (REGISTRATION_DISABLED · request req-9)',
      ),
    );
    expect(screen.getByRole('button', { name: /create account/i })).toBeEnabled();
  });

  it('returns to the sign-in form', async () => {
    const user = userEvent.setup();
    const onSwitchToSignIn = vi.fn();
    renderWithApp(<SignupScreen onSwitchToSignIn={onSwitchToSignIn} />);

    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(onSwitchToSignIn).toHaveBeenCalledTimes(1);
  });
});
