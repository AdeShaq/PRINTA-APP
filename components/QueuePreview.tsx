import React from 'react';
import { CheckIcon } from './icons';

/** What the product does, drawn in code: a file leaving the phone and landing in a shop's queue. */
const QueuePreview: React.FC = () => (
    <div aria-hidden="true" className="relative w-full max-w-[420px] mx-auto select-none">
        {/* The sheet, with a halftone photo and lines of text, like a real printout */}
        <div className="absolute -top-6 left-10 right-6 h-[300px] rounded-xl bg-white/90 rotate-[-4deg] shadow-2xl shadow-black/40" />
        <div className="relative rounded-xl bg-white text-slate-900 p-5 shadow-2xl shadow-black/40 rotate-[2deg]">
            <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono text-slate-500">Final-year-project.pdf</span>
                <span className="text-[11px] font-mono text-slate-400">24 pages</span>
            </div>
            <div className="mt-4 h-28 rounded-lg overflow-hidden bg-slate-900 relative">
                <div className="absolute inset-0 [background-image:radial-gradient(circle,rgba(96,165,250,0.95)_1.4px,transparent_1.9px)] [background-size:7px_7px] [mask-image:radial-gradient(ellipse_70%_80%_at_30%_60%,#000_10%,transparent_75%)]" />
                <div className="absolute inset-0 [background-image:radial-gradient(circle,rgba(255,255,255,0.7)_1px,transparent_1.5px)] [background-size:7px_7px] [background-position:3px_3px] [mask-image:radial-gradient(ellipse_40%_50%_at_75%_35%,#000_10%,transparent_80%)]" />
            </div>
            <div className="mt-4 space-y-2">
                <div className="h-2 w-[92%] rounded-full bg-slate-200" />
                <div className="h-2 w-[84%] rounded-full bg-slate-200" />
                <div className="h-2 w-[64%] rounded-full bg-slate-200" />
            </div>
        </div>
        {/* The shop's queue receiving it */}
        <div className="relative -mt-6 ml-auto w-[84%] rounded-2xl border border-white/10 bg-ink-2/95 backdrop-blur p-4 text-white shadow-2xl shadow-black/50">
            <div className="flex items-center justify-between">
                <p className="text-sm font-medium">Mama Chidi Prints</p>
                <span className="flex items-center gap-1.5 text-xs text-emerald-300"><span className="dot bg-emerald-400" />Online</span>
            </div>
            <ul className="mt-3 space-y-2">
                {[
                    { name: 'Final-year-project.pdf', who: 'Chidi O.', state: 'Sent', fresh: true },
                    { name: 'CV-2026.docx', who: 'Aisha B.', state: 'Printed', fresh: false },
                ].map((j) => (
                    <li key={j.name} className={`flex items-center gap-3 h-11 px-3 rounded-lg ${j.fresh ? 'bg-blue-500/15 ring-1 ring-blue-400/30' : 'bg-white/5'}`}>
                        <span className="grid place-items-center w-6 h-7 rounded-[3px] bg-white/90 text-[7px] font-mono text-slate-600">{j.name.split('.').pop()!.toUpperCase()}</span>
                        <span className="min-w-0 flex-grow">
                            <span className="block text-[13px] truncate">{j.name}</span>
                            <span className="block text-[11px] text-slate-400">{j.who}</span>
                        </span>
                        <span className={`flex items-center gap-1 text-[11px] ${j.fresh ? 'text-blue-300' : 'text-slate-400'}`}>
                            {!j.fresh && <CheckIcon className="w-3 h-3" />}{j.state}
                        </span>
                    </li>
                ))}
            </ul>
        </div>
    </div>
);

export default QueuePreview;
