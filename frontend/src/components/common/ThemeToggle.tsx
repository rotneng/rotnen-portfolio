import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import './ThemeToggle.css';

interface ThemeToggleProps {
  variant?: 'segmented' | 'icon';
  className?: string;
}

export function ThemeToggle({ variant = 'icon', className = '' }: ThemeToggleProps) {
  const { theme, setTheme, toggleTheme } = useTheme();

  if (variant === 'segmented') {
    return (
      <div
        className={`theme-segmented ${className}`.trim()}
        role="group"
        aria-label="Color theme"
      >
        <button
          type="button"
          className={`theme-segmented-btn ${theme === 'light' ? 'is-active' : ''}`}
          aria-pressed={theme === 'light'}
          onClick={() => setTheme('light')}
        >
          <Sun size={14} strokeWidth={1.9} />
          <span>Light</span>
        </button>
        <button
          type="button"
          className={`theme-segmented-btn ${theme === 'dark' ? 'is-active' : ''}`}
          aria-pressed={theme === 'dark'}
          onClick={() => setTheme('dark')}
        >
          <Moon size={14} strokeWidth={1.9} />
          <span>Dark</span>
        </button>
      </div>
    );
  }

  const nextLabel = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      className={`theme-icon-btn ${className}`.trim()}
      onClick={toggleTheme}
      aria-label={nextLabel}
      title={nextLabel}
    >
      {theme === 'dark' ? <Sun size={16} strokeWidth={1.9} /> : <Moon size={16} strokeWidth={1.9} />}
    </button>
  );
}
