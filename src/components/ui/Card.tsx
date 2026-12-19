import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverable?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  hoverable = false,
  className = '',
  ...props
}) => {
  return (
    <div
      className={`bg-[var(--surface)] border border-[var(--line)] rounded-xl p-5 transition-all duration-150 ${
        hoverable
          ? 'hover:border-[var(--line-strong)] hover:bg-[var(--surface-hover)] hover:shadow-xs cursor-pointer'
          : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

