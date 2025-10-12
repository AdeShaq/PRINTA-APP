import React, { useState } from 'react';
import { PhoneIcon, MessageSquareIcon, XIcon } from './icons';

const SupportButton: React.FC = () => {
    const [isOpen, setIsOpen] = useState(false);
    const supportNumber = '09058635469';
    const whatsappLink = `https://wa.me/${supportNumber.replace(/\s/g, '')}`;

    return (
        <div className="fixed bottom-6 right-6 z-50">
            {isOpen && (
                <div className="bg-white dark:bg-slate-800 p-4 rounded-lg shadow-lg space-y-4 mb-4 transition-all duration-300 ease-in-out">
                    <a href={`tel:${supportNumber}`} className="flex items-center gap-3 p-2 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200">
                        <PhoneIcon className="w-6 h-6 text-blue-500" />
                        <span className="font-medium">Call Support</span>
                    </a>
                    <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 p-2 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200">
                        <MessageSquareIcon className="w-6 h-6 text-green-500" />
                        <span className="font-medium">Chat on WhatsApp</span>
                    </a>
                </div>
            )}
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="w-16 h-16 bg-blue-600 text-white rounded-full shadow-lg flex items-center justify-center transform hover:scale-110 transition-transform focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                aria-label="Toggle Support Menu"
            >
                {isOpen ? <XIcon className="w-8 h-8" /> : <PhoneIcon className="w-8 h-8" />}
            </button>
        </div>
    );
};

export default SupportButton;