import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ChargeReview } from './charge-review';

const mocks = vi.hoisted(() => ({
  listUncertainReservations: vi.fn(),
  confirmProviderCost: vi.fn(),
}));
vi.mock('@/api/transport', () => ({ httpClient: mocks }));

describe('uncertain provider charges', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listUncertainReservations.mockResolvedValue([{
      id: 'reservation-1', userId: 'user-1', providerId: 'provider-1', credentialId: 'credential-1',
      task: 'IMAGE_GENERATION', reservedAmount: 0.04, currency: 'USD',
      createdAt: '2027-01-01T10:00:00Z',
    }]);
  });

  it('requires an explicit provider check before recording the confirmed cost', async () => {
    render(<ChargeReview />);
    fireEvent.click(await screen.findByRole('button', { name: 'Review charge' }));
    fireEvent.change(screen.getByLabelText('Confirmed provider cost (USD)'), { target: { value: '0.03' } });
    fireEvent.change(screen.getByLabelText('Reason or provider receipt reference'), { target: { value: 'Invoice 1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record confirmed cost' }));
    expect(mocks.confirmProviderCost).not.toHaveBeenCalled();

    fireEvent.click(screen.getByLabelText('I checked the provider’s billing records.'));
    mocks.confirmProviderCost.mockResolvedValue(undefined);
    mocks.listUncertainReservations.mockResolvedValue([]);
    fireEvent.click(screen.getByRole('button', { name: 'Record confirmed cost' }));
    await waitFor(() => expect(mocks.confirmProviderCost).toHaveBeenCalledWith('reservation-1', 0.03, 'Invoice 1'));
    expect(await screen.findByText(/generation outcome remains uncertain/i)).toBeInTheDocument();
  });

  it('rejects invalid amounts and missing reasons before sending a request', async () => {
    render(<ChargeReview />);
    fireEvent.click(await screen.findByRole('button', { name: 'Review charge' }));
    fireEvent.click(screen.getByLabelText('I checked the provider’s billing records.'));
    fireEvent.change(screen.getByLabelText('Confirmed provider cost (USD)'), { target: { value: '0.0000001' } });
    fireEvent.change(screen.getByLabelText('Reason or provider receipt reference'), { target: { value: 'Receipt' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record confirmed cost' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter the confirmed amount');
    fireEvent.change(screen.getByLabelText('Confirmed provider cost (USD)'), { target: { value: '0' } });
    fireEvent.change(screen.getByLabelText('Reason or provider receipt reference'), { target: { value: '  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record confirmed cost' }));
    expect(mocks.confirmProviderCost).not.toHaveBeenCalled();
  });

  it('shows a refresh error without offering to confirm a charge twice', async () => {
    render(<ChargeReview />);
    fireEvent.click(await screen.findByRole('button', { name: 'Review charge' }));
    fireEvent.change(screen.getByLabelText('Confirmed provider cost (USD)'), { target: { value: '0' } });
    fireEvent.change(screen.getByLabelText('Reason or provider receipt reference'), { target: { value: 'No charge' } });
    fireEvent.click(screen.getByLabelText('I checked the provider’s billing records.'));
    mocks.confirmProviderCost.mockResolvedValue(undefined);
    mocks.listUncertainReservations.mockRejectedValue(new Error('Refresh failed'));
    fireEvent.click(screen.getByRole('button', { name: 'Record confirmed cost' }));
    expect(await screen.findByRole('status')).toHaveTextContent('confirmed cost was recorded');
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Review charge' })).not.toBeInTheDocument();
  });
});
