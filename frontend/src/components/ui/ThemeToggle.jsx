import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export default function ThemeToggle({ className = '', showLabel = false }) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      onClick={toggleTheme}
      type="button"
      className={`p-2 rounded-xl border border-canvas-border dark:border-[#2B2738] bg-white dark:bg-[#181620] text-charcoal-700 dark:text-ivory hover:bg-ivory-200 dark:hover:bg-[#23202E] transition-all flex items-center gap-2 group select-none shadow-sm ${className}`}
      title={isDark ? 'Switch to Warm Ivory (Light mode)' : 'Switch to Dark Charcoal (Dark mode)'}
      aria-label="Toggle visual theme"
    >
      <div className="relative w-4 h-4 flex items-center justify-center">
        {isDark ? (
          <Sun className="w-4 h-4 text-lime transition-transform group-hover:rotate-45" />
        ) : (
          <Moon className="w-4 h-4 text-plum-900 transition-transform group-hover:-rotate-12" />
        )}
      </div>
      {showLabel && (
        <span className="text-xs font-medium font-display">
          {isDark ? 'Light' : 'Dark'}
        </span>
      )}
    </button>
  );
}
