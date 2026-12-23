import React, { useEffect, useRef, useState, forwardRef } from 'react';
import QRCode from 'qrcode';
import html2canvas from 'html2canvas';
import { PrintIcon, DownloadIcon } from './icons';
import { LogoNavbar } from './Logo';
import type { Printer } from '../types';

// Base64 encoded SVG for the copy icon. This is more reliable for html2canvas.
const copyIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="#6B7280" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h12a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>`;
const copyIconDataUrl = `data:image/svg+xml;base64,${typeof window !== 'undefined' ? window.btoa(copyIconSvg) : ''}`;


// A simplified, printable version of the QR Code modal.
// It accepts a pre-rendered QR code image data URL to ensure stability with html2canvas.
const PrintableQRCode = forwardRef<HTMLDivElement, { printer: Printer, qrCodeDataUrl: string | null }>(({ printer, qrCodeDataUrl }, ref) => {
    return (
        <div
            ref={ref}
            style={{
                width: '384px',
                padding: '16px',
                fontFamily: 'sans-serif',
                backgroundColor: '#ffffff',
                color: '#000000',
            }}
        >
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '24px' }}>
                <LogoNavbar className="h-12 w-auto" />
            </div>
            <h2 style={{ fontSize: '1.75rem', fontWeight: 'bold', textAlign: 'center', marginBottom: '24px', color: '#0f172a' }}>{printer.fullName}</h2>
            <p style={{ fontSize: '1.5rem', fontWeight: '900', textAlign: 'center', marginBottom: '8px', color: '#3B82F6', letterSpacing: '0.05em' }}>SCAN</p>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '16px' }}>
                {qrCodeDataUrl ? (
                    <img src={qrCodeDataUrl} alt="QR Code" style={{ width: '280px', height: '280px' }} />
                ) : (
                    <div style={{ width: '280px', height: '280px', backgroundColor: '#f0f0f0' }}></div>
                )}
            </div>
            {printer.printerCode && (
                <div style={{ textAlign: 'center', margin: '24px 0' }}>
                    <p style={{ fontSize: '1rem', color: '#475569', marginBottom: '12px' }}>Or use printer's unique code on the site below:</p>
                    <div
                        style={{
                            display: 'inline-block',
                            backgroundColor: '#F1F5F9',
                            padding: '12px 32px',
                            borderRadius: '12px',
                            border: '1px solid #E2E8F0'
                        }}
                    >
                        <span style={{ fontFamily: 'monospace', fontSize: '1.5rem', fontWeight: 'bold', letterSpacing: '0.15em', color: '#0F172A' }}>
                            {printer.printerCode.split('-').pop()}
                        </span>
                    </div>
                </div>
            )}
            <div style={{ textAlign: 'center', backgroundColor: '#EFF6FF', padding: '20px', borderRadius: '12px', marginTop: '24px' }}>
                <p style={{ fontWeight: 'bold', color: '#1E40AF', fontSize: '1.125rem', marginBottom: '4px', textTransform: 'capitalize' }}>{printer.bankName || 'Bank Name'}</p>
                <p style={{ fontSize: '1.5rem', fontWeight: '500', color: '#334155', letterSpacing: '0.05em', marginBottom: '8px' }}>{printer.accountNumber || '0000000000'}</p>
                <p style={{ fontSize: '1rem', color: '#64748B' }}>Lagos</p>
            </div>
            <div style={{ marginTop: '32px', textAlign: 'center' }}>
                <p style={{ fontSize: '0.875rem', color: '#475569', fontWeight: '500' }}>
                    https://printa-app.vercel.app/code
                </p>
            </div>
        </div>
    );
});


interface QRCodeModalProps {
    printer: Printer;
    onClose: () => void;
}

const QRCodeModal: React.FC<QRCodeModalProps> = ({ printer, onClose }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const printableRef = useRef<HTMLDivElement>(null);
    const [copied, setCopied] = useState(false);
    const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string | null>(null);

    const handleCopyCode = () => {
        if (!printer.printerCode || copied) return;
        navigator.clipboard.writeText(printer.printerCode).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
        });
    };

    const queryParams = new URLSearchParams({
        fullName: printer.fullName,
        bankName: printer.bankName,
        accountNumber: printer.accountNumber,
    });
    const qrUrl = `${window.location.origin}/p/${printer.uid}?${queryParams.toString()}`;

    useEffect(() => {
        // Generate QR for the visible canvas
        if (canvasRef.current) {
            QRCode.toCanvas(canvasRef.current, qrUrl, { width: 256, margin: 2, color: { dark: '#0a2540', light: '#ffffff' } }, (error) => {
                if (error) console.error(error);
            });
        }
        // Generate QR as a data URL for the printable version
        QRCode.toDataURL(qrUrl, { width: 256, margin: 2, color: { dark: '#0a2540', light: '#ffffff' } }, (err, url) => {
            if (err) console.error(err);
            setQrCodeDataUrl(url);
        });
    }, [qrUrl]);

    const getPrintableCanvas = async (): Promise<HTMLCanvasElement | null> => {
        const sourceElement = printableRef.current;
        if (!sourceElement) return null;

        const clonedElement = sourceElement.cloneNode(true) as HTMLElement;
        clonedElement.style.position = 'absolute';
        clonedElement.style.top = '-9999px';
        clonedElement.style.left = '0px';
        clonedElement.style.zIndex = '100';

        document.body.appendChild(clonedElement);

        try {
            const canvas = await html2canvas(clonedElement, {
                backgroundColor: '#ffffff',
                scale: 3,
                useCORS: true,
            });
            return canvas;
        } catch (error) {
            console.error("Error generating canvas:", error);
            return null;
        } finally {
            document.body.removeChild(clonedElement);
        }
    };

    const handleDownload = async () => {
        const canvas = await getPrintableCanvas();
        if (!canvas) return;

        canvas.toBlob((blob) => {
            if (blob) {
                const link = document.createElement('a');
                link.download = `printa-qr-${printer.fullName.toLowerCase().replace(/\s/g, '-')}.png`;
                link.href = URL.createObjectURL(blob);
                link.click();
                URL.revokeObjectURL(link.href);
            }
        }, 'image/png');
    };

    const handlePrint = async () => {
        const canvas = await getPrintableCanvas();
        if (!canvas) return;

        const imgData = canvas.toDataURL('image/png');

        const iframe = document.createElement('iframe');
        iframe.style.position = 'fixed';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        document.body.appendChild(iframe);

        const doc = iframe.contentWindow?.document;
        if (doc) {
            doc.open();
            doc.write(`
                <html>
                    <head>
                        <title>Print QR Code</title>
                        <style>
                            @media print { @page { size: auto; margin: 0; } body { margin: 1cm; display: flex; align-items: center; justify-content: center; } img { max-width: 100%; max-height: 95vh; object-fit: contain; } }
                        </style>
                    </head>
                    <body>
                        <img src="${imgData}" />
                    </body>
                </html>
            `);

            const img = doc.querySelector('img');
            if (img) {
                img.onload = () => {
                    iframe.contentWindow?.focus();
                    iframe.contentWindow?.print();
                    setTimeout(() => {
                        document.body.removeChild(iframe);
                    }, 500);
                };
            }
            doc.close();
        }
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-60 dark:bg-opacity-80 flex justify-center items-center z-50 p-4" onClick={onClose}>
            <div style={{ position: 'absolute', left: '-9999px' }}>
                <PrintableQRCode ref={printableRef} printer={printer} qrCodeDataUrl={qrCodeDataUrl} />
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl p-6 md:p-8 relative max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
                <div data-id="print-card" className="bg-white dark:bg-slate-900/50 p-4 font-sans rounded-lg">
                    <div className="flex justify-center mb-4">
                        <LogoNavbar className="h-10 w-auto" />
                    </div>
                    <h2 className="text-2xl font-semibold text-center text-slate-800 dark:text-white mb-4">{printer.fullName}</h2>
                    <div className="flex justify-center p-4 bg-white rounded-md">
                        <canvas ref={canvasRef} />
                    </div>
                    {printer.printerCode && (
                        <div className="text-center my-4">
                            <p data-id="no-print-text" className="text-sm text-slate-500 dark:text-slate-400">Or share your unique code:</p>
                            <div
                                className="mt-2 inline-flex items-center gap-2 bg-slate-100 dark:bg-slate-700 p-2 rounded-lg cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
                                onClick={handleCopyCode}
                                title="Click to copy"
                            >
                                <span data-id="printer-code" className="font-mono text-lg font-semibold text-slate-800 dark:text-slate-200 tracking-widest">
                                    {printer.printerCode.split('-').pop()}
                                </span>
                                <div className="w-5 h-5">
                                    {copied ? (
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-green-500" viewBox="0 0 20 20" fill="currentColor">
                                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                        </svg>
                                    ) : (
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-slate-500 dark:text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h12a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                                        </svg>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                    <div className="text-center bg-blue-50 dark:bg-slate-700 p-3 rounded-lg">
                        <p data-id="bank-name" className="font-semibold text-blue-900 dark:text-blue-300">{printer.bankName}</p>
                        <p data-id="account-number" className="text-lg text-slate-700 dark:text-slate-200 tracking-wider">{printer.accountNumber}</p>
                        {printer.businessAddress && (
                            <p data-id="address" className="text-sm text-gray-600 dark:text-slate-400 mt-2">{printer.businessAddress}</p>
                        )}
                    </div>
                    <div className="mt-4 text-center">
                        <p data-id="link-text" className="text-sm font-medium text-slate-600 dark:text-slate-400 break-all">
                            https://printa-app.vercel.app/code
                        </p>
                    </div>
                </div>

                <div className="mt-6 flex flex-col sm:flex-row gap-3 no-print">
                    <button onClick={handlePrint} className="flex-1 flex justify-center items-center gap-2 px-4 py-2.5 text-sm font-medium text-blue-700 bg-blue-100 border border-transparent rounded-md hover:bg-blue-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600 disabled:opacity-50"
                        disabled={!qrCodeDataUrl}>
                        <PrintIcon className="w-5 h-5" /> Print
                    </button>
                    <button onClick={handleDownload} className="flex-1 flex justify-center items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
                        disabled={!qrCodeDataUrl}>
                        <DownloadIcon className="w-5 h-5" /> Download
                    </button>
                </div>

                <button onClick={onClose} aria-label="Close modal" className="absolute top-2 right-2 p-1 text-gray-400 hover:text-gray-600 rounded-full bg-gray-100 hover:bg-gray-200 no-print dark:bg-slate-700 dark:hover:bg-slate-600 dark:text-gray-400 dark:hover:text-white">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
            </div>
        </div>
    );
};
export default QRCodeModal;