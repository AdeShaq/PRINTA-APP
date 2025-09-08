import { useEffect } from 'react';

export const useTheme = () => {
    useEffect(() => {
        const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

        const handleChange = () => {
            if (mediaQuery.matches) {
                document.documentElement.classList.add('dark');
            } else {
                document.documentElement.classList.remove('dark');
            }
        };

        // Set the theme on initial load
        handleChange();

        // Listen for changes
        mediaQuery.addEventListener('change', handleChange);

        // Cleanup listener on component unmount
        return () => {
            mediaQuery.removeEventListener('change', handleChange);
        };
    }, []);
};
