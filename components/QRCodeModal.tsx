import React, { useEffect, useRef, useState } from 'react';
import { PrintIcon, DownloadIcon } from './icons';
import { drawPoster, shortCode } from './qrPoster';
import type { Printer } from '../types';

interface QRCodeModalProps {
    printer: Printer;
    onClose: () => void;
}

// Shows the shop's own counter poster (A4, 300 dpi) and lets the printer print or download it.
const QRCodeModal: React.FC<QRCodeModalProps> = ({ printer, onClose }) => {
    const previewRef = useRef<HTMLDivElement>(null);
    const [poster, setPoster] = useState<HTMLCanvasElement | null>(null);
    const [failed, setFailed] = useState(false);
    const [copied, setCopied] = useState(false);
    const code = shortCode(printer.printerCode);

    useEffect(() => {
        let live = true;
        drawPoster(printer, window.location.origin)
            .then((c) => { if (live) setPoster(c); })
            .catch((e) => { console.error(e); if (live) setFailed(true); });
        return () => { live = false; };
    }, [printer]);

    useEffect(() => {
        const box = previewRef.current;
        if (!box || !poster) return;
        poster.style.cssText = 'display:block;width:100%;height:auto;border-radius:8px';
        poster.setAttribute('role', 'img');
        poster.setAttribute('aria-label', `PRINTA counter poster for ${printer.fullName}`);
        box.replaceChildren(poster);
    }, [poster, printer.fullName]);

    const handleCopyCode = () => {
        if (!code || copied) return;
        navigator.clipboard.writeText(code).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
        });
    };

    const toBlob = () => new Promise<Blob | null>((resolve) => (poster ? poster.toBlob(resolve, 'image/png') : resolve(null)));

    const handleDownload = async () => {
        const blob = await toBlob();
        if (!blob) return;
        const link = document.createElement('a');
        link.download = `printa-poster-${(printer.fullName || 'shop').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
        link.href = URL.createObjectURL(blob);
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    };

    const handlePrint = async () => {
        const blob = await toBlob();
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const iframe = document.createElement('iframe');
        iframe.style.cssText = 'position:fixed;width:0;height:0;border:0';
        document.body.appendChild(iframe);
        const doc = iframe.contentWindow?.document;
        if (!doc) return;
        doc.open();
        doc.write('<!doctype html><html><head><title>PRINTA poster</title><style>@page{size:A4 portrait;margin:0}html,body{margin:0}img{display:block;width:210mm;height:297mm}</style></head><body><img alt=""></body></html>');
        doc.close();
        const img = doc.querySelector('img');
        if (!img) return;
        img.onload = () => {
            iframe.contentWindow?.focus();
            iframe.contentWindow?.print();
            setTimeout(() => { document.body.removeChild(iframe); URL.revokeObjectURL(url); }, 1000);
        };
        img.src = url;
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-60 dark:bg-opacity-80 flex justify-center items-center z-50 p-4" onClick={onClose}>
            <div className="card shadow-xl p-5 md:p-6 relative max-w-sm w-full max-h-[92vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white pr-8">Your counter poster</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Print it on A4 and put it where customers can scan it.</p>

                <div ref={previewRef} className="mt-4 aspect-[210/297] w-full rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-sm text-slate-500">
                    {failed ? 'The poster could not be drawn. Refresh and try again.' : 'Drawing your poster…'}
                </div>

                {code && (
                    <div className="text-center mt-4">
                        <p className="text-sm text-slate-500 dark:text-slate-400">Or give customers this code</p>
                        <button
                            type="button"
                            onClick={handleCopyCode}
                            className="mt-2 inline-flex items-center gap-2 bg-slate-100 dark:bg-slate-700 px-3 py-2 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
                            title="Copy code"
                        >
                            <span className="font-mono text-lg font-semibold text-slate-800 dark:text-slate-200 tracking-widest">{code}</span>
                            <span className="text-xs text-slate-500 dark:text-slate-400">{copied ? 'Copied' : 'Copy'}</span>
                        </button>
                    </div>
                )}

                <div className="mt-5 flex flex-col sm:flex-row gap-3">
                    <button onClick={handlePrint} className="btn btn-secondary flex-1" disabled={!poster}>
                        <PrintIcon className="w-5 h-5" /> Print
                    </button>
                    <button onClick={handleDownload} className="btn btn-primary flex-1" disabled={!poster}>
                        <DownloadIcon className="w-5 h-5" /> Download
                    </button>
                </div>

                <button onClick={onClose} aria-label="Close" className="absolute top-3 right-3 p-1 text-slate-400 hover:text-slate-600 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 dark:text-slate-400 dark:hover:text-white">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
            </div>
        </div>
    );
};
export default QRCodeModal;
