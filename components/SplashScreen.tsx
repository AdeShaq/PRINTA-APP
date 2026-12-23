import React from 'react';
import { LogoFull } from './Logo';

// Shown briefly on first load. A single fade in, no looping animation.
const SplashScreen: React.FC = () => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-50 dark:bg-slate-900">
        <LogoFull className="animate-enter" />
    </div>
);

export default SplashScreen;
