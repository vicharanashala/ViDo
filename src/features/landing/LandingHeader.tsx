import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui';
import { useAuth } from '../auth';

export interface LandingHeaderProps {
  onGoogleSignInClick?: () => void;
}

export const LandingHeader: React.FC<LandingHeaderProps> = ({ onGoogleSignInClick }) => {
  const { user, signInWithGoogle } = useAuth();

  const handleSignIn = () => {
    if (onGoogleSignInClick) {
      onGoogleSignInClick();
    } else {
      void signInWithGoogle();
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-[var(--canvas)]/95 backdrop-blur-xs border-b border-[var(--line)]">
      <div className="max-w-[1400px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-md bg-[var(--accent)] text-white flex items-center justify-center font-display font-extrabold text-sm">
            V
          </div>
          <span className="font-display font-bold text-lg tracking-[-0.02em] text-[var(--ink)]">
            ViDo
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--muted)]">
          <a href="#preview" className="hover:text-[var(--ink)] transition-colors">
            How it works
          </a>
          <a href="#use-cases" className="hover:text-[var(--ink)] transition-colors">
            Use Cases
          </a>
          <a href="#benefits" className="hover:text-[var(--ink)] transition-colors">
            Principles
          </a>
          <Link to="/style-lab" className="hover:text-[var(--ink)] transition-colors">
            Themes
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          <Link to="/preview">
            <Button variant="ghost" size="sm">
              Live Preview
            </Button>
          </Link>
          {user ? (
            <Link to="/workspace">
              <Button variant="primary" size="sm">
                Open Workspace
              </Button>
            </Link>
          ) : (
            <Button variant="secondary" size="sm" onClick={handleSignIn}>
              Sign In
            </Button>
          )}
        </div>
      </div>
    </header>
  );
};
