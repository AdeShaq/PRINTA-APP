import React from 'react';
import { LogoFull } from './Logo';

// Shown briefly on first load. A single fade in, no looping animation.
const SplashScreen: React.FC = () => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink">
        <div aria-hidden="true" className="halftone absolute inset-0" />
        <LogoFull onInk className="relative animate-enter" />
    </div>
);

export default SplashScreen;
