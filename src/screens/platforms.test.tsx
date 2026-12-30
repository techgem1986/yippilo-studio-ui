import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from '@/api/client';
import { AppProvider } from '@/store/app-store';
import { PlatformsScreen } from './platforms';

function renderPlatforms() {
  return render(
    <MemoryRouter>
      <AppProvider>
        <PlatformsScreen />
      </AppProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  // The seeded workspace has a RUNNING render job, so the job ticker would re-render outside act(). Turn it off here.
  vi.spyOn(api, 'tick').mockReturnValue(false);
});

describe('PlatformsScreen', () => {
  it('lists the three destinations with their setup requirements', () => {
    renderPlatforms();

    expect(screen.getByRole('heading', { name: 'Social accounts' })).toBeInTheDocument();
    expect(screen.getByText(/sign in to Google and allow Yippilo to upload/i)).toBeInTheDocument();
    expect(screen.getAllByText(/sign in to (Facebook|Instagram)/i)).toHaveLength(2);
    // Creator words only — no integration jargon on this screen (COPY-005).
    expect(screen.queryByText(/OAuth|PKCE|googleapis|pages_show_list|MinIO|§/)).not.toBeInTheDocument();
  });

  it('shows the seeded accounts with their token health', () => {
    renderPlatforms();

    expect(screen.getByText('@yippilo.studio')).toBeInTheDocument();
    expect(screen.getByText('1 expired')).toBeInTheDocument();
    expect(screen.getByText(/expires in \d+d/)).toBeInTheDocument();
  });

  it('onboards another account through the simulated OAuth consent flow', async () => {
    const user = userEvent.setup();
    renderPlatforms();
    const rowsBefore = screen.getAllByRole('row').length;

    await user.click(screen.getAllByRole('button', { name: /add another account/i })[0]);

    expect(await screen.findByText('What you’re allowing')).toBeInTheDocument();
    expect(screen.getByText('Upload videos to your channel')).toBeInTheDocument();
    expect(screen.queryByText(/googleapis|PKCE/i)).not.toBeInTheDocument();

    await user.type(screen.getByRole('textbox'), 'Yippilo Labs');
    await user.click(screen.getByRole('button', { name: /authorize with google/i }));

    const done = await screen.findByRole('button', { name: /^done$/i }, { timeout: 3000 });
    await user.click(done);

    expect(await screen.findByText('Yippilo Labs')).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(rowsBefore + 1);
  });

  it('reconnects an expired token and clears the warning', async () => {
    const user = userEvent.setup();
    renderPlatforms();
    expect(screen.getByText('1 expired')).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /^reconnect$/i })[0]);

    await waitFor(() => expect(screen.queryByText('1 expired')).not.toBeInTheDocument(), { timeout: 3000 });
    expect(screen.queryByText(/expired \d+d ago/)).not.toBeInTheDocument();
  });
});
