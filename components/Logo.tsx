import React from 'react';

export const LogoFull: React.FC<{ className?: string, light?: boolean }> = ({ className, light = false }) => (
    <svg 
        viewBox="0 0 336 54" 
        xmlns="http://www.w3.org/2000/svg" 
        className={className} 
        aria-label="PRINTA Logo"
        role="img"
    >
        <defs>
            <filter id="blue-glow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#3B82F6" floodOpacity="0.7"/>
                <feDropShadow dx="0" dy="1" stdDeviation="1" floodColor="#3B82F6" floodOpacity="1"/>
            </filter>
             <filter id="white-glow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="rgba(255,255,255,0.4)"/>
                <feDropShadow dx="0" dy="1" stdDeviation="1" floodColor="rgba(255,255,255,0.6)"/>
            </filter>
        </defs>
        <text 
            x="50%" 
            y="50%" 
            dy=".35em" 
            textAnchor="middle" 
            fontFamily="Space Grotesk, sans-serif" 
            fontSize="58" 
            fontWeight="bold" 
            fill={light ? "#FFFFFF" : "#1E293B"}
            filter={light ? "url(#white-glow)" : "url(#blue-glow)"}
            letterSpacing="-0.02em"
        >
            PRINTA
        </text>
    </svg>
);

export const LogoNavbar: React.FC<{ className?: string }> = ({ className }) => (
    <svg 
        viewBox="0 0 231 62" 
        xmlns="http://www.w3.org/2000/svg" 
        className={className}
        aria-label="PRINTA Logo"
        role="img"
    >
        <g clipPath="url(#clip0_105_2)">
            <rect width="60" height="60" rx="12" fill="#1E293B"/>
            <path d="M19 16H30C33.3137 16 36 18.6863 36 22C36 25.3137 33.3137 28 30 28H24V44H19V16Z" fill="#3B82F6"/>
            <text 
                x="80" 
                y="31" 
                dy=".3em"
                fontFamily="Space Grotesk, sans-serif" 
                fontSize="36" 
                fontWeight="bold" 
                fill="#1E293B"
            >
                PRINTA
            </text>
        </g>
        <defs>
            <clipPath id="clip0_105_2">
                <rect width="231" height="62"/>
            </clipPath>
        </defs>
    </svg>
);