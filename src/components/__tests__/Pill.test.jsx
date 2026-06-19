import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Pill } from '../Pill';

describe('Pill', () => {
  it('renders children correctly', () => {
    render(<Pill>Test Content</Pill>);
    expect(screen.getByText('Test Content')).toBeInTheDocument();
  });

  it('uses slate as default tone', () => {
    const { container } = render(<Pill>Default</Pill>);
    expect(container.firstChild).toHaveClass('bg-slate-500/10');
    expect(container.firstChild).toHaveClass('text-slate-400');
  });

  it('supports custom tone colors', () => {
    const { container } = render(<Pill tone="emerald">Live</Pill>);
    expect(container.firstChild).toHaveClass('bg-emerald-500/10');
    expect(container.firstChild).toHaveClass('text-emerald-400');
  });

  it('applies correct styling classes', () => {
    const { container } = render(<Pill>Styled</Pill>);
    expect(container.firstChild).toHaveClass('rounded-full');
    expect(container.firstChild).toHaveClass('text-xs');
    expect(container.firstChild).toHaveClass('px-2');
    expect(container.firstChild).toHaveClass('font-medium');
  });
});
