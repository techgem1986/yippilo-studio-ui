import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ProviderModelDto } from '@/api/contracts';
import { ModelPriceEditor } from './model-price-editor';
import { UsageBreakdownTable } from './usage-breakdown-table';

describe('usage accuracy', () => {
  it('shows an unknown cost as a dash and hides the empty actual cost column', () => {
    render(
      <UsageBreakdownTable
        title="By model"
        subtitle=""
        formatCost={(amount) => `$${amount}`}
        rows={[
          {
            key: 'm',
            label: 'Flux',
            usage: { calls: 2, failedCalls: 0, unpricedCalls: 2, actualUsage: { image: 2 }, estimatedUsage: {} },
          },
        ]}
      />,
    );

    expect(screen.queryByText('Actual cost')).toBeNull();
    expect(screen.queryByText('$0')).toBeNull();
    expect(screen.getByText('2 images')).toBeTruthy();
  });

  it('saves only the prices that were filled in', () => {
    const onSave = vi.fn();
    const model = { displayName: 'Gemini', capabilities: ['TEXT'], pricing: {} } as unknown as ProviderModelDto;
    render(<ModelPriceEditor model={model} busy={false} onSave={onSave} />);

    expect(screen.getByText('No price set')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Edit price for Gemini' }));
    fireEvent.change(screen.getByLabelText('USD per 1k input tokens'), { target: { value: '0.5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save price' }));

    expect(onSave).toHaveBeenCalledWith({ inputPer1k: 0.5 });
  });
});
