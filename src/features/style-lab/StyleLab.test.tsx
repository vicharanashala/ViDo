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
    expect(screen.getByText('Midnight Lavender')).toBeInTheDocument();
    expect(screen.getByText('Terracotta Linen')).toBeInTheDocument();
    expect(screen.getByText('Coastal Mist')).toBeInTheDocument();
    expect(screen.getByText('Forest Night')).toBeInTheDocument();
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

    fireEvent.click(screen.getByTestId('accent-card-ocean'));
    expect(document.documentElement.getAttribute('data-accent')).toBe('ocean');
    expect(localStorage.getItem('vido_accent')).toBe('ocean');

    fireEvent.click(screen.getByTestId('accent-card-obsidian'));
    expect(document.documentElement.getAttribute('data-accent')).toBe('obsidian');
    expect(localStorage.getItem('vido_accent')).toBe('obsidian');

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
