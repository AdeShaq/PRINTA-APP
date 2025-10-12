import React, { useState } from 'react';
import { PhoneIcon } from './icons'; // Assuming you have a PhoneIcon

const SupportButton: React.FC = () => {
    const [isOpen, setIsOpen] = useState(false);
    const supportNumber = '09058635469';
    const whatsappLink = `https://wa.me/${supportNumber.replace(/\s/g, '')}`;

    return (
        <>
            <div className="fixed bottom-6 right-6 z-50">
                <button
                    onClick={() => setIsOpen(!isOpen)}
                    className="w-16 h-16 bg-blue-600 text-white rounded-full shadow-lg flex items-center justify-center transform hover:scale-110 transition-transform"
                    aria-label="Support"
                >
                    <PhoneIcon className="w-8 h-8" />
                </button>
            </div>
            {isOpen && (
                <div className="fixed bottom-24 right-6 z-50 bg-white dark:bg-slate-800 p-4 rounded-lg shadow-lg space-y-3">
                    <a href={`tel:${supportNumber}`} className="flex items-center gap-3 p-2 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700">
                        <PhoneIcon className="w-6 h-6 text-blue-600" />
                        <span>Call Support</span>
                    </a>
                    <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 p-2 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700">
                        <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6 text-green-500" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.487 5.235 3.487 8.413.003 6.556-5.338 11.891-11.893 11.891-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.885-.002 2.02.634 3.963 1.762 5.488l-1.122 4.096 4.195-1.1zm7.532-6.987c-.424-.212-2.518-1.24-2.922-1.38-.403-.14-.695-.212-.987.212-.292.424-.987 1.24-.987 1.24s-.292.354-.584.141c-1.258-.883-2.11-1.628-2.922-2.922-.14-.292.14-.584.14-.584s.212-.292.354-.584c.14-.292.282-.584.424-.876.142-.292.07-.584-.071-.794-.14-.212-.987-2.518-.987-2.518s-.424-.424-.876-.424c-.452 0-.987.424-.987.424s-1.122 1.122-1.122 2.812c0 1.69.987 3.276 1.122 3.568.14.292 2.245 3.488 5.462 4.82 1.122.424 1.98.695 2.67.876.876.212 1.69-.071 1.98-.354.292-.282.987-1.122.987-1.122s.212-.212.424-.424c.212-.212.212-.424.071-.636z"/>
                        </svg>
                        <span>Chat on WhatsApp</span>
                    </a>
                </div>
            )}
        </>
    );
};

export default SupportButton;