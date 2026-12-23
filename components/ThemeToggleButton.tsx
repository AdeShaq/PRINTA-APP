import React from 'react';
import { useTheme } from '../hooks/useTheme';
import { SunIcon, MoonIcon } from './icons';

const ThemeToggleButton: React.FC<{ onInk?: boolean }> = ({ onInk }) => {
  const { theme, toggleTheme } = useTheme();
  const next = theme === 'light' ? 'dark' : 'light';

  return (
    <button onClick={toggleTheme} className={`btn btn-icon ${onInk ? 'text-slate-300 hover:bg-surface/10 hover:text-white' : 'btn-ghost'}`} aria-label={`Switch to ${next} theme`}>
      {theme === 'light' ? <MoonIcon className="w-[18px] h-[18px]" /> : <SunIcon className="w-[18px] h-[18px]" />}
    </button>
  );
};

export default ThemeToggleButton;
