import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { StyleLab } from './StyleLab';

describe('StyleLab', () => {
  it('renders title and new Warm Mineral accent options', () => {
    render(
      <BrowserRouter>
        <StyleLab />
      </BrowserRouter>
    );

    expect(screen.getByRole('heading', { name: /ViDo Theme & Accent Lab/i })).toBeInTheDocument();
    expect(screen.getByText('Pine Teal')).toBeInTheDocument();
    expect(screen.getByText('Plum Slate')).toBeInTheDocument();
    expect(screen.getByText('Moss Olive')).toBeInTheDocument();
  });

  it('switches active accent theme on selection', () => {
    render(
      <BrowserRouter>
        <StyleLab />
      </BrowserRouter>
    );

    expect(document.documentElement.getAttribute('data-accent')).toBe('blue');

    fireEvent.click(screen.getByTestId('accent-card-indigo'));
    expect(document.documentElement.getAttribute('data-accent')).toBe('indigo');

    fireEvent.click(screen.getByTestId('accent-card-green'));
    expect(document.documentElement.getAttribute('data-accent')).toBe('green');
  });

  it('renders component testing controls', () => {
    render(
      <BrowserRouter>
        <StyleLab />
      </BrowserRouter>
    );

    expect(screen.getByRole('button', { name: /primary button/i })).toBeInTheDocument();
    expect(screen.getByText(/In Progress/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/task title/i)).toBeInTheDocument();
  });
});
