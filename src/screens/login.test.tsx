import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginScreen } from './login';

const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  firebaseLogin: vi.fn(),
  signIn: vi.fn(),
  google: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock('@/store/app-context', () => ({
  useApp: () => ({ login: mocks.login, firebaseLogin: mocks.firebaseLogin, sessionNotice: null }),
}));
vi.mock('@/lib/firebase', () => ({
  getFirebaseAuth: () => ({}),
  firebaseSignInWithEmailPassword: mocks.signIn,
  firebaseSignInWithGoogle: mocks.google,
  firebaseSignOut: mocks.signOut,
  firebaseResetPassword: vi.fn(),
  firebaseResendVerification: vi.fn(),
}));

describe('Firebase sign in', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.signIn.mockResolvedValue('firebase-token');
    mocks.google.mockResolvedValue('google-token');
    mocks.firebaseLogin.mockResolvedValue(undefined);
    mocks.signOut.mockResolvedValue(undefined);
  });

  it('exchanges the Firebase email token for a backend session', async () => {
    render(<MemoryRouter><LoginScreen /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'user@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(mocks.firebaseLogin).toHaveBeenCalledWith('firebase-token'));
    expect(mocks.login).not.toHaveBeenCalled();
  });

  it('signs out of Firebase if backend session creation fails', async () => {
    mocks.firebaseLogin.mockRejectedValue(new Error('Account disabled'));
    render(<MemoryRouter><LoginScreen /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    expect(await screen.findByText('Account disabled')).toBeInTheDocument();
    expect(mocks.firebaseLogin).toHaveBeenCalledWith('google-token');
    expect(mocks.signOut).toHaveBeenCalled();
  });
});
