import React, { useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import QRCode from 'qrcode';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { PrintIcon, DownloadIcon } from './icons';
import { LogoNavbar } from './Logo';
import type { Printer } from '../types';

interface QRCodeModalProps {
    printer: Printer;
    onClose: () => void;
}

const QRCodeModal: React.FC<QRCodeModalProps> = ({ printer, onClose }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const cardRef = useRef<HTMLDivElement>(null);
    
    // The QR code carries only the printer ID. The upload page always loads the
    // payment details from the server, so a tampered link cannot change them.
    const qrUrl = `${window.location.origin}${window.location.pathname}#/p/${encodeURIComponent(printer.uid)}`;

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [onClose]);

    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(qrUrl);
            toast.success('Link copied.');
        } catch {
            toast.error('Could not copy the link.');
        }
    };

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
                canvas.toBlob(function(blob) {
                    if (blob) {
                        const link = document.createElement('a');
                        link.download = `printa-qr-${printer.fullName.toLowerCase().replace(/\s/g, '-')}.png`;
                        link.href = URL.createObjectURL(blob);
                        link.click();
                        setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
                    }
                }, 'image/png');
            }).catch(() => toast.error('Could not prepare the image. Please try again.'));
        }
    };
    
    const handlePrint = () => {
        const cardElement = cardRef.current;
        if (!cardElement) return;

        html2canvas(cardElement, {
            backgroundColor: '#ffffff',
            scale: 2,
            useCORS: true,
        }).then(canvas => {
            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF({
                orientation: 'portrait',
                unit: 'px',
                format: [canvas.width, canvas.height]
            });
            pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
            pdf.autoPrint();
            const win = window.open(pdf.output('bloburl').toString(), '_blank');
            if (!win) toast.error('Allow pop-ups to print, or use Download instead.');
        }).catch(() => toast.error('Could not prepare the poster. Please try again.'));
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex justify-center items-center z-50 p-4" onClick={onClose}>
            <div role="dialog" aria-modal="true" aria-label="Your QR code" className="bg-white rounded-xl shadow-2xl p-6 md:p-8 relative max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
                 <div ref={cardRef} className="bg-white p-4 font-sans">
                    <div className="flex justify-center mb-4">
                        <LogoNavbar className="h-10 w-auto" />
                    </div>
                    <h2 className="text-2xl font-bold text-center text-slate-800 mb-4">{printer.fullName}</h2>
                    <div className="flex justify-center">
                        <canvas ref={canvasRef} />
                    </div>
                    <div className="text-center mt-4 bg-blue-50 p-3 rounded-lg">
                        <p className="font-semibold text-blue-900">{printer.bankName}</p>
                        <p className="text-lg text-slate-700 tracking-wider">{printer.accountNumber}</p>
                        {printer.accountName && <p className="text-sm text-slate-600">{printer.accountName}</p>}
                        {printer.businessAddress && (
                            <p className="text-sm text-gray-600 mt-2">{printer.businessAddress}</p>
                        )}
                    </div>
                </div>

                {!printer.verified && (
                    <p role="alert" className="mt-4 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded p-2 no-print">
                        Customers can scan this code, but they can't send files until you confirm your email address.
                    </p>
                )}
                <button onClick={copyLink} className="mt-4 w-full text-sm font-medium text-blue-600 hover:text-blue-500 no-print">Copy link to your upload page</button>
                <div className="mt-3 flex flex-col sm:flex-row gap-3 no-print">
                    <button onClick={handlePrint} className="flex-1 flex justify-center items-center gap-2 px-4 py-2.5 text-sm font-medium text-blue-700 bg-blue-100 border border-transparent rounded-md hover:bg-blue-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
                        <PrintIcon className="w-5 h-5"/> Print
                    </button>
                    <button onClick={handleDownload} className="flex-1 flex justify-center items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
                        <DownloadIcon className="w-5 h-5"/> Download
                    </button>
                </div>

                <button onClick={onClose} aria-label="Close" className="absolute top-2 right-2 p-1 text-gray-400 hover:text-gray-600 rounded-full bg-gray-100 hover:bg-gray-200 no-print">
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
            </div>
        </div>
    );
};

export default QRCodeModal;
