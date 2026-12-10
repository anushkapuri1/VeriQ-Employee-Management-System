import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export default function ThemeToggle({ className = '', showLabel = false }) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      onClick={toggleTheme}
      type="button"
      className={`p-2 rounded-lg border border-brand-border dark:border-brandDark-border bg-brand-card dark:bg-brandDark-card text-brand-text dark:text-brandDark-text hover:bg-brand-sidebar dark:hover:bg-brandDark-sidebar transition-all flex items-center gap-2 select-none shadow-sm ${className}`}
      title={isDark ? 'Switch to Light theme' : 'Switch to Dark theme'}
      aria-label="Toggle visual theme"
    >
      <div className="relative w-4 h-4 flex items-center justify-center">
        {isDark ? (
          <Sun className="w-4 h-4 text-brand-accent transition-transform hover:rotate-45" />
        ) : (
          <Moon className="w-4 h-4 text-brand-primary transition-transform hover:-rotate-12" />
        )}
      </div>
      {showLabel && (
        <span className="text-xs font-semibold">
          {isDark ? 'Light Mode' : 'Dark Mode'}
        </span>
      )}
    </button>
  );
}
