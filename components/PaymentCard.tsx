import React, { useState } from 'react';
import { CheckIcon, CopyIcon } from './icons';

/**
 * The printer's bank details as a physical card: deep blue, printer's halftone in
 * the corner, the account number set large in mono with a copy button.
 */
const PaymentCard: React.FC<{
    bankName: string;
    accountNumber?: string;
    accountName?: string;
    label?: string;
    amount?: string;
}> = ({ bankName, accountNumber, accountName, label = 'Pay by transfer', amount }) => {
    const [copied, setCopied] = useState(false);
    const copy = () => {
        if (accountNumber) navigator.clipboard.writeText(accountNumber).catch(() => {});
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1600);
    };
    // Group the 10 digits as 3-3-4 so they are easy to read out and type.
    const grouped = accountNumber?.replace(/^(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3') ?? '';

    return (
        <div className="relative isolate overflow-hidden rounded-2xl p-5 sm:p-6 text-white shadow-xl shadow-blue-950/30 bg-[linear-gradient(140deg,#2563eb_0%,#1d4ed8_45%,#1e3a8a_100%)] aspect-[1.6/1] max-h-[260px] flex flex-col">
            <div aria-hidden="true" className="absolute inset-0 -z-10 [background-image:radial-gradient(circle,rgba(255,255,255,0.28)_1.2px,transparent_1.7px)] [background-size:9px_9px] [mask-image:radial-gradient(ellipse_70%_80%_at_100%_0%,#000_0%,transparent_70%)]" />
            <div aria-hidden="true" className="absolute -right-10 -bottom-16 -z-10 w-56 h-56 rounded-full border-[28px] border-white/[0.06]" />
            <div className="flex items-start justify-between gap-3">
                <div>
                    <p className="text-xs text-blue-100/80">{label}</p>
                    <p className="mt-0.5 text-base font-medium">{bankName}</p>
                </div>
                {amount
                    ? <p className="text-right"><span className="block text-xs text-blue-100/80">Amount</span><span className="text-lg font-semibold num">{amount}</span></p>
                    : <span aria-hidden="true" className="w-9 h-7 rounded-md bg-gradient-to-br from-amber-200 to-amber-400/80 ring-1 ring-black/10" />}
            </div>
            <div className="mt-auto">
                <div className="flex items-center gap-2">
                    <p className="text-[26px] sm:text-[28px] leading-none font-mono font-medium tracking-wide num">{grouped}</p>
                    <button onClick={copy} className="grid place-items-center w-9 h-9 rounded-lg bg-white/10 hover:bg-surface/20 transition-colors" aria-label={copied ? 'Copied' : 'Copy account number'}>
                        {copied ? <CheckIcon className="w-4 h-4" /> : <CopyIcon className="w-4 h-4" />}
                    </button>
                    <span aria-live="polite" className={`text-xs text-blue-50 transition-opacity ${copied ? 'opacity-100' : 'opacity-0'}`}>Copied</span>
                </div>
                <div className="mt-3 flex items-end justify-between gap-3">
                    <p className="text-sm uppercase tracking-wide text-blue-50/90 truncate">{accountName || ' '}</p>
                    <span className="text-xs font-semibold tracking-tight text-white/70">PRINTA</span>
                </div>
            </div>
        </div>
    );
};

export default PaymentCard;
