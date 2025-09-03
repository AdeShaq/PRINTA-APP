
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
    const qrUrl = `${window.location.origin}${window.location.pathname}#/p/${printer.uid}`;

    useEffect(() => {
        if (canvasRef.current) {
            QRCode.toCanvas(canvasRef.current, qrUrl, { width: 256, margin: 2, color: { dark: '#0a2540', light: '#ffffff' } }, (error) => {
                if (error) console.error(error);
            });
        }
    }, [qrUrl]);

    const handleDownload = () => {
        if (cardRef.current) {
            html2canvas(cardRef.current, { 
                backgroundColor: '#ffffff',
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
       if (cardRef.current) {
            html2canvas(cardRef.current, { 
                backgroundColor: '#ffffff', // Ensure a solid white background for printing
                scale: 2 // Increase resolution for better print quality
            }).then(canvas => {
                const dataUrl = canvas.toDataURL('image/png');
                
                const iframe = document.createElement('iframe');
                iframe.style.position = 'absolute';
                iframe.style.width = '0';
                iframe.style.height = '0';
                iframe.style.border = '0';
                
                document.body.appendChild(iframe);
                
                iframe.contentDocument?.write(`<html><head><title>Print QR Code</title></head><body style="text-align:center; margin: 0; padding: 20px;"><img src="${dataUrl}" style="max-width: 100%;" /></body></html>`);
                iframe.contentDocument?.close();
                
                iframe.onload = function() {
                    iframe.contentWindow?.focus();
                    iframe.contentWindow?.print();
                    document.body.removeChild(iframe);
                };
            });
        }
    }

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50 p-4" onClick={onClose}>
            <div className="bg-white rounded-xl shadow-2xl p-6 md:p-8 relative max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
                 <div ref={cardRef} className="bg-white p-4">
                    <h2 className="text-2xl font-bold text-center text-slate-800 mb-4">{printer.fullName}</h2>
                    <div className="flex justify-center">
                        <canvas ref={canvasRef} />
                    </div>
                    <div className="text-center mt-4 bg-blue-50 p-3 rounded-lg">
                        <p className="font-semibold text-blue-900">{printer.bankName}</p>
                        <p className="text-lg text-slate-700 tracking-wider">{printer.accountNumber}</p>
                    </div>
                </div>

                <div className="mt-6 flex flex-col sm:flex-row gap-3">
                    <button onClick={handlePrint} className="flex-1 flex justify-center items-center gap-2 px-4 py-2.5 text-sm font-medium text-blue-700 bg-blue-100 border border-transparent rounded-md hover:bg-blue-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
                        <PrintIcon className="w-5 h-5"/> Print
                    </button>
                    <button onClick={handleDownload} className="flex-1 flex justify-center items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
                        <DownloadIcon className="w-5 h-5"/> Download
                    </button>
                </div>

                <button onClick={onClose} className="absolute top-2 right-2 p-1 text-gray-400 hover:text-gray-600 rounded-full bg-gray-100 hover:bg-gray-200">
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
            </div>
        </div>
    );
};

export default QRCodeModal;