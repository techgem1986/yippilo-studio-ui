import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LOCAL_JOURNEY_OPTIONS } from '@/data/journey-catalog';
import { CaptionStyleStep } from './step-captions';

describe('CaptionStyleStep', () => {
  it('previews every caption style as a thumbnail card with its name', () => {
    render(
      <CaptionStyleStep
        styles={LOCAL_JOURNEY_OPTIONS.captionStyles}
        value="bold-stroke"
        onChange={() => undefined}
      />,
    );

    expect(screen.getByRole('radiogroup', { name: 'Caption style' })).toBeInTheDocument();
    for (const style of LOCAL_JOURNEY_OPTIONS.captionStyles) {
      expect(screen.getByText(style.name)).toBeInTheDocument();
    }
    // One preview word per card, drawn inside the style's own thumbnail frame (the lowercase
    // styles preview the lowercase word).
    expect(screen.getAllByText('Sample')).toHaveLength(10);
    expect(screen.getAllByText('sample')).toHaveLength(2);
    expect(screen.getAllByRole('radio')).toHaveLength(
      LOCAL_JOURNEY_OPTIONS.captionStyles.length,
    );
  });

  it('reports the picked style and describes how it reveals captions', () => {
    const onChange = vi.fn();
    render(
      <CaptionStyleStep
        styles={LOCAL_JOURNEY_OPTIONS.captionStyles}
        value="clarity"
        onChange={onChange}
      />,
    );

    expect(screen.getByText(/Clarity reveals captions word by word/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /Elegant/ }));
    expect(onChange).toHaveBeenCalledWith('elegant');
  });
});