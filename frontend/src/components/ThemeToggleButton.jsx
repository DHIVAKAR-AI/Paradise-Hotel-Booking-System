import React from 'react';
import { useTheme } from '../context/ThemeContext.jsx';

export default function ThemeToggleButton({ className = '', showLabel = true }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      className={`theme-toggle-btn ${className}`.trim()}
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
    >
      <span className="theme-icon-container">
        <i className="bi bi-sun-fill icon-sun"></i>
        <i className="bi bi-moon-stars-fill icon-moon"></i>
      </span>
      {showLabel && <span className="theme-text">{isDark ? 'Light' : 'Dark'}</span>}
    </button>
  );
}
