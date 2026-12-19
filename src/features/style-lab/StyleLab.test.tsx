import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { StyleLab } from './StyleLab';

describe('StyleLab', () => {
  it('renders title and Momentum accent options', () => {
    render(
      <BrowserRouter>
        <StyleLab />
      </BrowserRouter>
    );

    expect(screen.getByRole('heading', { name: /ViDo Theme & Accent Lab/i })).toBeInTheDocument();
    expect(screen.getByText('Chartreuse Sage')).toBeInTheDocument();
    expect(screen.getByText('Periwinkle Lavender')).toBeInTheDocument();
    expect(screen.getByText('Apricot Meadow')).toBeInTheDocument();
  });

  it('switches active accent theme on selection and persists it', () => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-accent');
    render(
      <BrowserRouter>
        <StyleLab />
      </BrowserRouter>
    );

    expect(document.documentElement.getAttribute('data-accent')).toBe('blue');

    fireEvent.click(screen.getByTestId('accent-card-indigo'));
    expect(document.documentElement.getAttribute('data-accent')).toBe('indigo');
    expect(localStorage.getItem('vido_accent')).toBe('indigo');

    fireEvent.click(screen.getByTestId('accent-card-green'));
    expect(document.documentElement.getAttribute('data-accent')).toBe('green');
    expect(localStorage.getItem('vido_accent')).toBe('green');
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
