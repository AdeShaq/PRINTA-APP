import React from 'react';
import type { PrintJob } from '../types';
import { DownloadIcon, PrintIcon, TrashIcon, CheckIcon, ShareIcon, SaveIcon } from './icons';
import { formatBytes } from '../services/files';
import { RETENTION } from '../shared/validation.js';

export interface JobActions {
    onSelect: (id: string) => void;
    onComplete: (job: PrintJob) => void;
    onTogglePaid: (job: PrintJob) => void;
    onToggleSaved: (job: PrintJob) => void;
    onDownload: (job: PrintJob) => void;
    onPrint: (job: PrintJob) => void;
    onShare: (job: PrintJob) => void;
    onDelete: (job: PrintJob) => void;
}

/** When the cleanup function will delete this job (mirrors functions/cleanup). */
export function deletionTime(job: PrintJob): number {
    const created = new Date(job.createdAt).getTime();
    return job.saved
        ? created + RETENTION.SAVED_JOB_DAYS * 24 * 60 * 60 * 1000
        : created + RETENTION.JOB_HOURS * 60 * 60 * 1000;
}

export function timeRemaining(job: PrintJob, now = Date.now()): string {
    const diff = deletionTime(job) - now;
    if (diff <= 0) return 'Expired';
    const hours = Math.floor(diff / 3_600_000);
    if (hours >= 48) return `Deletes in ${Math.floor(hours / 24)} days`;
    if (hours > 0) return `Deletes in ~${hours}h`;
    const minutes = Math.floor(diff / 60_000);
    return minutes > 0 ? `Deletes in ${minutes}m` : 'Deletes soon';
}

const iconBtn = 'p-2 rounded-full transition-colors disabled:opacity-40 disabled:cursor-not-allowed';

interface JobCardProps extends JobActions {
    job: PrintJob;
    isSelected: boolean;
    busy: boolean;
    cardRef?: React.Ref<HTMLDivElement>;
    actionsRef?: React.Ref<HTMLDivElement>;
}

const JobCard: React.FC<JobCardProps> = ({ job, isSelected, busy, cardRef, actionsRef, ...a }) => {
    const date = new Date(job.createdAt);
    const expired = deletionTime(job) <= Date.now();
    return (
        <div ref={cardRef} className={`p-4 rounded-lg shadow-md flex items-start gap-4 transition-all ${isSelected ? 'bg-blue-50 border-blue-300 border' : 'bg-white'} ${job.status === 'completed' ? 'opacity-75' : ''}`}>
            <div className="flex-shrink-0 pt-1">
                <input type="checkbox" checked={isSelected} onChange={() => a.onSelect(job.id)} className="h-5 w-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer" aria-label={`Select ${job.fileName}`} />
            </div>
            <div className="flex-grow min-w-0 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <p className="font-semibold text-blue-800 break-all">{job.fileName}</p>
                        {job.status === 'completed'
                            ? <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">Completed</span>
                            : <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">Pending</span>}
                        {job.paid && <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">Paid</span>}
                        {job.saved && <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-200 text-slate-700">Saved</span>}
                    </div>
                    <p className="text-sm text-gray-600">
                        From <span className="font-medium">{job.customerName}</span>
                        {job.reference && <> · Ref <span className="font-mono font-medium">{job.reference}</span></>}
                    </p>
                    <p className="text-sm text-gray-600">
                        {job.copies} {job.copies === 1 ? 'copy' : 'copies'} · {job.colorMode === 'color' ? 'Colour' : 'Black & white'}
                        {job.fileSize ? ` · ${formatBytes(job.fileSize)}` : ''}
                    </p>
                    {job.notes && <p className="mt-1 text-sm text-slate-700 bg-slate-50 rounded px-2 py-1 whitespace-pre-line break-words">“{job.notes}”</p>}
                    <div className="flex items-center gap-x-3 gap-y-1 flex-wrap mt-1">
                        <p className="text-xs text-gray-400">{date.toLocaleDateString('en-NG')} at {date.toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' })}</p>
                        <p className={`text-xs font-medium ${expired ? 'text-red-600' : 'text-amber-600'}`}>{timeRemaining(job)}</p>
                    </div>
                </div>
                <div ref={actionsRef} className="flex items-center flex-wrap gap-1 justify-end flex-shrink-0">
                    {job.status === 'pending' && (
                        <button onClick={() => a.onComplete(job)} disabled={busy} className={`${iconBtn} text-green-600 hover:bg-green-100`} aria-label={`Mark ${job.fileName} as completed`} title="Mark completed"><CheckIcon className="w-5 h-5" /></button>
                    )}
                    <button onClick={() => a.onTogglePaid(job)} disabled={busy} className={`${iconBtn} text-xs font-semibold ${job.paid ? 'text-blue-700 hover:bg-blue-100' : 'text-gray-500 hover:bg-gray-100'}`} aria-label={job.paid ? 'Mark as unpaid' : 'Mark as paid'} title={job.paid ? 'Mark as unpaid' : 'Mark as paid'}>₦</button>
                    <button onClick={() => a.onToggleSaved(job)} disabled={busy} className={`${iconBtn} text-gray-600 hover:bg-blue-100 hover:text-blue-700`} aria-label={job.saved ? 'Unsave job' : `Keep for ${RETENTION.SAVED_JOB_DAYS} days`} title={job.saved ? 'Unsave' : `Keep for ${RETENTION.SAVED_JOB_DAYS} days`}><SaveIcon className="w-5 h-5" isSaved={job.saved} /></button>
                    <button onClick={() => a.onDownload(job)} disabled={busy || expired} className={`${iconBtn} text-gray-600 hover:bg-blue-100 hover:text-blue-700`} aria-label={`Download ${job.fileName}`} title="Download"><DownloadIcon className="w-5 h-5" /></button>
                    <button onClick={() => a.onPrint(job)} disabled={busy || expired} className={`${iconBtn} text-gray-600 hover:bg-blue-100 hover:text-blue-700`} aria-label={`Print ${job.fileName}`} title="Print"><PrintIcon className="w-5 h-5" /></button>
                    <button onClick={() => a.onShare(job)} disabled={busy || expired} className={`${iconBtn} text-gray-600 hover:bg-blue-100 hover:text-blue-700`} aria-label={`Share ${job.fileName}`} title="Share"><ShareIcon className="w-5 h-5" /></button>
                    <button onClick={() => a.onDelete(job)} disabled={busy} className={`${iconBtn} text-red-500 hover:bg-red-100`} aria-label={`Delete ${job.fileName}`} title="Delete"><TrashIcon className="w-5 h-5" /></button>
                </div>
            </div>
        </div>
    );
};

export default React.memo(JobCard);
