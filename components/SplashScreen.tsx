import React from 'react';
import { LogoFull } from './Logo';

const SplashScreen: React.FC = () => {
    return (
        <div className="fixed inset-0 bg-white flex items-center justify-center z-50">
            <style>
                {`
                    @keyframes pulse {
                        0%, 100% {
                            transform: scale(1);
                            opacity: 1;
                        }
                        50% {
                            transform: scale(1.05);
                            opacity: 0.9;
                        }
                    }
                    .animate-pulse-subtle {
                        animation: pulse 2.5s ease-in-out infinite;
                    }
                `}
            </style>
            <LogoFull className="w-48 h-auto animate-pulse-subtle" />
        </div>
    );
};

export default SplashScreen;
