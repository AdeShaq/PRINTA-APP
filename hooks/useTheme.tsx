import { useEffect, useState, useCallback } from 'react';

type Theme = 'light' | 'dark';

// This hook manages the application's theme, persisting the user's choice.
export const useTheme = () => {
    // Initialize state from localStorage or default to 'light'
    const [theme, setTheme] = useState<Theme>(() => {
        if (typeof window !== 'undefined') {
            const storedTheme = localStorage.getItem('theme') as Theme | null;
            if (storedTheme) {
                return storedTheme;
            }
        }
        // Default theme is 'light'
        return 'light';
    });

    useEffect(() => {
        const root = window.document.documentElement;

        // Remove the opposite theme class and add the current one
        const oldTheme = theme === 'light' ? 'dark' : 'light';
        root.classList.remove(oldTheme);
        root.classList.add(theme);

        // Save the user's preference to localStorage
        localStorage.setItem('theme', theme);
    }, [theme]);

    const toggleTheme = useCallback(() => {
        setTheme(prevTheme => (prevTheme === 'light' ? 'dark' : 'light'));
    }, []);

    return { theme, toggleTheme };
};
