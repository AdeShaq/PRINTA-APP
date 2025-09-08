import React from 'react';
import { LogoFull } from './Logo';

const SplashScreen: React.FC = () => {
    return (
        <div className="flex items-center justify-center h-screen bg-white dark:bg-slate-900">
            <div className="animate-pulse">
                <LogoFull className="h-12 w-auto" />
            </div>
        </div>
    );
};

export default SplashScreen;
