import React, { useState } from 'react';
import { PhoneIcon, MessageSquareIcon, XIcon } from './icons';

const SupportButton: React.FC = () => {
    const [isOpen, setIsOpen] = useState(false);
    const supportNumber = '09058635469';
    const whatsappLink = `https://wa.me/${supportNumber.replace(/\s/g, '')}`;

    return (
        <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-2 no-print">
            {isOpen && (
                <div id="support-menu" className="w-56 p-1 rounded-xl border border-slate-200 bg-white shadow-lg shadow-slate-900/5 dark:border-slate-700 dark:bg-slate-800 animate-enter">
                    <a href={`tel:${supportNumber}`} className="flex items-center gap-3 h-10 px-3 rounded-lg text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors">
                        <PhoneIcon className="w-[18px] h-[18px] text-slate-500 dark:text-slate-400" />
                        Call support
                    </a>
                    <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 h-10 px-3 rounded-lg text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors">
                        <MessageSquareIcon className="w-[18px] h-[18px] text-slate-500 dark:text-slate-400" />
                        Chat on WhatsApp
                    </a>
                </div>
            )}
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="w-12 h-12 rounded-full bg-slate-900 text-white shadow-lg shadow-slate-900/10 flex items-center justify-center transition-[background-color,transform] hover:bg-slate-800 active:scale-95 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
                aria-label={isOpen ? 'Close support menu' : 'Contact support'}
                aria-expanded={isOpen}
                aria-controls="support-menu"
            >
                {isOpen ? <XIcon className="w-5 h-5" /> : <PhoneIcon className="w-5 h-5" />}
            </button>
        </div>
    );
};

export default SupportButton;
