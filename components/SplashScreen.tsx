import React from 'react';
import { Logo } from './Logo';

const SplashScreen: React.FC = () => {
    return (
        <div className="flex items-center justify-center h-screen bg-white">
            <div className="animate-pulse">
                <Logo className="h-20 w-auto" />
            </div>
        </div>
    );
};

export default SplashScreen;
