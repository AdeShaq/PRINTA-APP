import React, { lazy, Suspense } from 'react';

// The animated halftone is decoration, so it loads on its own after the page.
const PatternWaves = lazy(() => import('./bits/PatternWaves'));

/**
 * PRINTA's brand surface: deep ink with a moving field of halftone dots, the
 * pattern every printer makes. A CSS halftone sits underneath, so the band still
 * looks right on phones without WebGL or when motion is turned off.
 */
const BrandBand: React.FC<{
    children: React.ReactNode;
    className?: string;
    /** Where the dots fade out. */
    fade?: 'edges' | 'bottom' | 'top' | 'center' | 'none';
    intensity?: number;
    as?: 'section' | 'div' | 'header' | 'aside';
}> = ({ children, className = '', fade = 'edges', intensity = 0.55, as: Tag = 'section' }) => (
    <Tag className={`relative isolate overflow-hidden bg-ink text-white ${className}`}>
        <div aria-hidden="true" className="halftone absolute inset-0 -z-10" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 pointer-events-auto">
            <Suspense fallback={null}>
                <PatternWaves
                    preset="silk"
                    pattern="dot"
                    color="#3b82f6"
                    backgroundColor="#0a1024"
                    opacity={intensity}
                    fade={fade}
                    fadeSize={0.6}
                    speed={0.25}
                    spacing={10}
                    cursorStrength={0.4}
                />
            </Suspense>
        </div>
        {children}
    </Tag>
);

export default BrandBand;
