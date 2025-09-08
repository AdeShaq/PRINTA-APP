import React, { useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import html2canvas from 'html2canvas';
import { PrintIcon, DownloadIcon } from './icons';
import type { Printer } from '../types';

interface QRCodeModalProps {
    printer: Printer;
    onClose: () => void;
}

const QRCodeModal: React.FC<QRCodeModalProps> = ({ printer, onClose }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const cardRef = useRef<HTMLDivElement>(null);
    
    // CONSTRUCT a clearer URL with individual search parameters.
    // This is more robust and easier to debug than a single base64 blob.
    const queryParams = new URLSearchParams({
        fullName: printer.fullName,
        bankName: printer.bankName,
        accountNumber: printer.accountNumber,
    });
    const qrUrl = `${window.location.origin}${window.location.pathname}#/p/${printer.uid}?${queryParams.toString()}`;

    useEffect(() => {
        const isDarkMode = document.documentElement.classList.contains('dark');
        const qrColor = {
            dark: isDarkMode ? '#EFF6FF' : '#1E293B', // Light blue on dark, dark slate on light
            light: isDarkMode ? '#1E293B' : '#FFFFFF', // Dark slate on dark, white on light
        };

        if (canvasRef.current) {
            QRCode.toCanvas(canvasRef.current, qrUrl, { width: 256, margin: 2, color: qrColor }, (error) => {
                if (error) console.error(error);
            });
        }
    }, [qrUrl]);

    const handleDownload = () => {
        if (cardRef.current) {
            const isDarkMode = document.documentElement.classList.contains('dark');
            html2canvas(cardRef.current, { 
                backgroundColor: isDarkMode ? '#1e293b' : '#ffffff', // slate-800
                scale: 2 
            }).then(canvas => {
                const link = document.createElement('a');
                link.download = `printa-qr-${printer.fullName.toLowerCase().replace(/\s/g, '-')}.png`;
                link.href = canvas.toDataURL('image/png');
                link.click();
            });
        }
    };
    
    const handlePrint = () => {
        const cardElement = cardRef.current;
        if (!cardElement) return;

        const onAfterPrint = () => {
            cardElement.classList.remove('print-section');
            window.removeEventListener('afterprint', onAfterPrint);
        };

        window.addEventListener('afterprint', onAfterPrint);
        cardElement.classList.add('print-section');
        window.print();
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex justify-center items-center z-50 p-4" onClick={onClose}>
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl p-6 md:p-8 relative max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
                 <div ref={cardRef} className="bg-white dark:bg-slate-800 p-4">
                    <h2 className="text-2xl font-bold text-center text-slate-800 dark:text-slate-100 mb-4">{printer.fullName}</h2>
                    <div className="flex justify-center bg-white dark:bg-slate-800 rounded-lg overflow-hidden">
                        <canvas ref={canvasRef} />
                    </div>
                    <div className="text-center mt-4 bg-blue-50 dark:bg-slate-700 p-3 rounded-lg">
                        <p className="font-semibold text-blue-900 dark:text-blue-200">{printer.bankName}</p>
                        <p className="text-lg text-slate-700 dark:text-slate-200 tracking-wider">{printer.accountNumber}</p>
                    </div>
                </div>

                <div className="mt-6 flex flex-col sm:flex-row gap-3 no-print">
                    <button onClick={handlePrint} className="flex-1 flex justify-center items-center gap-2 px-4 py-2.5 text-sm font-medium text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-900/40 border border-transparent rounded-md hover:bg-blue-200 dark:hover:bg-blue-900/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
                        <PrintIcon className="w-5 h-5"/> Print
                    </button>
                    <button onClick={handleDownload} className="flex-1 flex justify-center items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
                        <DownloadIcon className="w-5 h-5"/> Download
                    </button>
                </div>

                <button onClick={onClose} className="absolute top-2 right-2 p-1 text-gray-400 dark:text-slate-400 hover:text-gray-600 dark:hover:text-slate-200 rounded-full bg-gray-100 dark:bg-slate-700 hover:bg-gray-200 dark:hover:bg-slate-600 no-print">
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
            </div>
        </div>
    );
};

export default QRCodeModal;
