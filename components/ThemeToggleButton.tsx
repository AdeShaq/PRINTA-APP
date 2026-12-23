import React from 'react';
import { useTheme } from '../hooks/useTheme';
import { SunIcon, MoonIcon } from './icons';

const ThemeToggleButton: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const next = theme === 'light' ? 'dark' : 'light';

  return (
    <button onClick={toggleTheme} className="btn btn-ghost btn-icon" aria-label={`Switch to ${next} theme`}>
      {theme === 'light' ? <MoonIcon className="w-[18px] h-[18px]" /> : <SunIcon className="w-[18px] h-[18px]" />}
    </button>
  );
};

export default ThemeToggleButton;
