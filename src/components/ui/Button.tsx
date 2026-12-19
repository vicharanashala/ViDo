import React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled,
  ...props
}) => {
  const baseStyles =
    'inline-flex items-center justify-center font-medium transition-all duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 cursor-pointer select-none whitespace-nowrap';

  const sizeStyles = {
    sm: 'text-xs px-2.5 py-1.5 rounded-lg gap-1.5',
    md: 'text-sm px-4 py-2 rounded-lg gap-2',
    lg: 'text-sm sm:text-base px-5 py-2.5 rounded-xl gap-2',
  }[size];

  const variantStyles = {
    primary:
      'bg-[var(--accent)] text-white hover:brightness-95 active:brightness-90 focus-visible:outline-[var(--accent)] shadow-xs',
    secondary:
      'bg-[var(--surface)] text-[var(--ink)] border border-[var(--line)] hover:bg-[var(--surface-hover)] hover:border-[var(--line-strong)] active:bg-[var(--rail)] focus-visible:outline-[var(--accent)] shadow-2xs',
    ghost:
      'bg-transparent text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--rail)]/70 focus-visible:outline-[var(--accent)]',
    danger:
      'bg-[var(--red)] text-white hover:brightness-95 active:brightness-90 focus-visible:outline-[var(--red)] shadow-xs',
  }[variant];

  return (
    <button
      className={`${baseStyles} ${sizeStyles} ${variantStyles} ${className}`}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  );
};

