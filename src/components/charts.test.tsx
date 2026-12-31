import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { VBarChart } from './charts';

const items = [
  { label: 'Dec 28', value: 0.15, color: 'hsl(var(--primary))' },
  { label: 'Dec 29', value: 0, color: 'hsl(var(--primary))' },
];

describe('VBarChart (LAYOUT-001)', () => {
  it('paints a valid gradient for every bucket with a value', () => {
    render(<VBarChart items={items} format={(value) => `$${value.toFixed(2)}`} />);

    const bars = document.querySelectorAll<HTMLDivElement>('div[style*="linear-gradient"]');
    expect(bars).toHaveLength(1);
    const background = bars[0].style.background;
    expect(background).toContain('linear-gradient');
    // The old `hsl(var(--primary))55` suffix is not a colour, so the browser dropped the whole paint.
    expect(background).not.toMatch(/hsl\([^)]*\)\d{2}/);
    expect(background).toContain('color-mix');
  });

  it('renders a zero bucket with no bar while keeping its labels aligned', () => {
    render(<VBarChart items={items} format={(value) => `$${value.toFixed(2)}`} />);

    expect(screen.getByText('Dec 29')).toBeInTheDocument();
    expect(screen.getByText('$0.00')).toBeInTheDocument();
    expect(screen.getByText('$0.15')).toBeInTheDocument();
  });
});
