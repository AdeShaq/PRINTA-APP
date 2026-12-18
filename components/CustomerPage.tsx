import React, { useState, useEffect, useMemo, useRef, useCallback, ChangeEvent, DragEvent } from 'react';
import { useParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
    getPublicProfile, ensureCustomerSession, uploadFile, submitJob, deleteUploadedFile,
    listMySubmissions, ApiError,
} from '../services/appwrite';
import type { PublicProfile, PrintJob, ColorMode } from '../types';
import { CopyIcon, UploadCloudIcon, CheckCircleIcon, ExternalLinkIcon, SpinnerIcon, AlertTriangleIcon, TrashIcon } from './icons';
import { findBank } from '../services/bankInfo';
import { checkFileBeforeUpload, sanitizeFileName, validateSubmission, LIMITS, ALLOWED_EXTENSIONS, RETENTION } from '../shared/validation.js';
import { formatBytes, formatNaira } from '../services/files';
import { inputClass } from './ProfileFields';
import Footer from './Footer';

interface QueuedFile {
    key: string;
    file: File;
    status: 'queued' | 'uploading' | 'uploaded' | 'error';
    fileId?: string;
    progress: number;
    error?: string;
}

interface Receipt {
    reference: string;
    count: number;
    message?: string;
}

const ACCEPT = ALLOWED_EXTENSIONS.map((e) => `.${e}`).join(',');
const RECENT_BANK_CHANGE_MS = 72 * 60 * 60 * 1000;

const StatusPill: React.FC<{ job: PrintJob }> = ({ job }) => {
    if (job.status === 'completed') return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">Ready</span>;
    if (job.paid) return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">Payment confirmed</span>;
    return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">Received</span>;
};

const CustomerPage: React.FC = () => {
    const { printerId = '' } = useParams<{ printerId: string }>();
    const [printer, setPrinter] = useState<PublicProfile | null>(null);
    const [loadState, setLoadState] = useState<'loading' | 'ready' | 'not-found' | 'error'>('loading');

    const [customerName, setCustomerName] = useState('');
    const [copies, setCopies] = useState(1);
    const [colorMode, setColorMode] = useState<ColorMode>('bw');
    const [notes, setNotes] = useState('');
    const [acceptedTerms, setAcceptedTerms] = useState(false);
    const [queue, setQueue] = useState<QueuedFile[]>([]);
    const [busy, setBusy] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    const [receipt, setReceipt] = useState<Receipt | null>(null);
    const [dragging, setDragging] = useState(false);
    const [copied, setCopied] = useState(false);
    const [bankInfo, setBankInfo] = useState<string | null>(null);

    const sessionIdRef = useRef<string | null>(null);
    const [myJobs, setMyJobs] = useState<PrintJob[]>([]);

    // Always load payment details from the server. Values in the link are ignored:
    // older QR codes carried them in the URL, which let anyone swap the account number.
    useEffect(() => {
        let cancelled = false;
        setLoadState('loading');
        getPublicProfile(printerId)
            .then((p) => {
                if (cancelled) return;
                setPrinter(p);
                setLoadState(p ? 'ready' : 'not-found');
            })
            .catch(() => !cancelled && setLoadState('error'));
        return () => { cancelled = true; };
    }, [printerId]);

    const refreshMyJobs = useCallback(async () => {
        if (!sessionIdRef.current) return;
        try {
            setMyJobs(await listMySubmissions(sessionIdRef.current, printerId));
        } catch {
            // Status is a convenience; ignore transient errors.
        }
    }, [printerId]);

    // Customers who already sent something from this browser see its status.
    useEffect(() => {
        if (loadState !== 'ready') return;
        let timer: number | undefined;
        (async () => {
            try {
                sessionIdRef.current = await ensureCustomerSession();
                await refreshMyJobs();
            } catch {
                // Session creation can fail if anonymous sign-in is disabled; uploads will show the error.
            }
            timer = window.setInterval(() => {
                if (document.visibilityState === 'visible') refreshMyJobs();
            }, 20_000);
        })();
        return () => window.clearInterval(timer);
    }, [loadState, refreshMyJobs]);

    const recentBankChange = useMemo(() => {
        if (!printer?.bankDetailsUpdatedAt) return false;
        return Date.now() - new Date(printer.bankDetailsUpdatedAt).getTime() < RECENT_BANK_CHANGE_MS;
    }, [printer]);

    const addFiles = (files: FileList | File[]) => {
        const incoming = Array.from(files);
        const errors: string[] = [];
        setQueue((prev) => {
            const next = [...prev];
            for (const file of incoming) {
                const key = `${file.name}-${file.size}-${file.lastModified}`;
                if (next.some((q) => q.key === key)) continue;
                const problem = checkFileBeforeUpload(file);
                if (problem) {
                    errors.push(problem);
                    continue;
                }
                if (next.length >= LIMITS.MAX_FILES_PER_SUBMISSION) {
                    errors.push(`You can send up to ${LIMITS.MAX_FILES_PER_SUBMISSION} files at a time.`);
                    break;
                }
                next.push({ key, file, status: 'queued', progress: 0 });
            }
            return next;
        });
        errors.forEach((msg) => toast.error(msg));
        setFormError(null);
    };

    const removeFile = (key: string) => {
        setQueue((prev) => {
            const item = prev.find((q) => q.key === key);
            if (item?.fileId) deleteUploadedFile(item.fileId);
            return prev.filter((q) => q.key !== key);
        });
    };

    const onInputChange = (e: ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) addFiles(e.target.files);
        e.target.value = ''; // allow choosing the same file again after removing it
    };

    const onDrop = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setDragging(false);
        if (!busy && e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
    };

    const updateItem = (key: string, patch: Partial<QueuedFile>) =>
        setQueue((prev) => prev.map((q) => (q.key === key ? { ...q, ...patch } : q)));

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError(null);
        const check = validateSubmission({
            printerId, customerName, copies, colorMode, notes, acceptedTerms,
            fileIds: queue.length ? queue.map((_, i) => `f${i}`) : [],
        });
        if (!check.ok) {
            setFieldErrors(check.errors);
            setFormError(Object.values(check.errors)[0]);
            return;
        }
        setFieldErrors({});
        setBusy(true);

        try {
            const ownerId = sessionIdRef.current || (sessionIdRef.current = await ensureCustomerSession());

            // Upload anything not uploaded yet (retries skip files that already made it).
            const uploadedIds: string[] = [];
            let failed = 0;
            for (const item of queue) {
                if (item.status === 'uploaded' && item.fileId) {
                    uploadedIds.push(item.fileId);
                    continue;
                }
                updateItem(item.key, { status: 'uploading', progress: 0, error: undefined });
                try {
                    const res = await uploadFile(item.file, ownerId, (fraction) => updateItem(item.key, { progress: fraction }));
                    updateItem(item.key, { status: 'uploaded', fileId: res.$id, progress: 1 });
                    uploadedIds.push(res.$id);
                } catch (err: any) {
                    failed++;
                    const message = err?.code === 400 && /extension|size/i.test(err?.message || '')
                        ? 'This file type or size is not allowed.'
                        : 'Upload failed. Check your connection and try again.';
                    updateItem(item.key, { status: 'error', error: message });
                }
            }
            if (failed > 0) {
                setFormError(`${failed} file(s) failed to upload. Press "Send to printer" again to retry them.`);
                return;
            }

            const result = await submitJob({ printerId, customerName, copies, colorMode, notes, fileIds: uploadedIds, acceptedTerms });
            setReceipt({ reference: result.reference, count: result.jobIds.length, message: result.partial ? result.message : undefined });
            setQueue([]);
            setNotes('');
            toast.success('Files sent to the printer!');
            refreshMyJobs();
        } catch (err) {
            if (err instanceof ApiError) {
                if (err.fields) setFieldErrors(err.fields);
                setFormError(err.message);
                // Files the server rejected were deleted; make the user pick them again.
                if (err.status === 400 || err.status === 409) {
                    setQueue((prev) => prev.map((q) => (q.status === 'uploaded' ? { ...q, status: 'queued', fileId: undefined, progress: 0 } : q)));
                }
            } else {
                setFormError('Something went wrong. Please try again.');
            }
        } finally {
            setBusy(false);
        }
    };

    const copyAccountNumber = async () => {
        if (!printer) return;
        try {
            await navigator.clipboard.writeText(printer.accountNumber);
            toast.success('Account number copied.');
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            toast.error('Could not copy. Please copy the number manually.');
        }
    };

    const openBankApp = () => {
        if (!printer) return;
        navigator.clipboard.writeText(printer.accountNumber).catch(() => {});
        const bank = findBank(printer.bankName);
        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
        if (!bank || (isIOS && !bank.iosLink) || (!isIOS && !bank.deepLink)) {
            setBankInfo('Account number copied. Please open your banking app.');
            return;
        }
        if (isIOS) {
            setBankInfo(`Account number copied. Opening ${bank.name} in the App Store…`);
            window.location.href = bank.iosLink!;
            return;
        }
        setBankInfo(`Account number copied. Opening your ${bank.name} app…`);
        const fallback = window.setTimeout(() => setBankInfo("Couldn't open the app. The account number is copied: paste it in your banking app."), 2500);
        const onHide = () => {
            if (document.visibilityState === 'hidden') {
                window.clearTimeout(fallback);
                document.removeEventListener('visibilitychange', onHide);
                setTimeout(() => setBankInfo(null), 1500);
            }
        };
        document.addEventListener('visibilitychange', onHide);
        window.location.href = bank.deepLink!;
    };

    const centered = (content: React.ReactNode) => (
        <div className="min-h-screen bg-slate-100 flex flex-col">
            <main className="flex-grow flex items-center justify-center p-4">{content}</main>
            <Footer />
        </div>
    );

    if (loadState === 'loading') return centered(<p className="text-slate-500 animate-pulse">Loading printer…</p>);
    if (loadState === 'error') return centered(<p role="alert" className="text-red-700 bg-red-100 p-4 rounded-md">Could not load this printer. Check your connection and refresh the page.</p>);
    if (loadState === 'not-found' || !printer) {
        return centered(
            <div className="max-w-md text-center bg-white p-8 rounded-xl shadow">
                <AlertTriangleIcon className="w-10 h-10 mx-auto text-amber-500" />
                <h1 className="mt-3 text-xl font-semibold text-slate-800">Printer not found</h1>
                <p className="mt-2 text-sm text-slate-600">This QR code or link is not linked to an active PRINTA printer. Ask the shop for their current QR code.</p>
            </div>,
        );
    }

    const priceBw = formatNaira(printer.priceBw);
    const priceColor = formatNaira(printer.priceColor);
    const canSend = printer.acceptingJobs && printer.verified;

    return (
        <div className="min-h-screen bg-slate-100 flex flex-col">
            <main className="flex-grow flex justify-center p-4 sm:p-6 lg:p-8">
                <div className="w-full max-w-lg space-y-6">
                    <section className="bg-white rounded-xl shadow-lg p-6 sm:p-8">
                        <h1 className="text-2xl sm:text-3xl font-bold text-center text-slate-800 break-words">{printer.fullName}</h1>
                        {printer.businessAddress && <p className="text-center text-sm text-slate-500 mt-1">{printer.businessAddress}</p>}
                        <p className="text-center mt-2">
                            {printer.verified ? (
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-green-700 bg-green-50 px-2 py-0.5 rounded-full"><CheckCircleIcon className="w-3.5 h-3.5" /> Verified PRINTA printer</span>
                            ) : (
                                <span className="text-xs font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">Not yet verified</span>
                            )}
                        </p>

                        {(priceBw || priceColor) && (
                            <div className="mt-4 flex justify-center gap-4 text-sm text-slate-600">
                                {priceBw && <span>B&amp;W: <strong>{priceBw}</strong>/page</span>}
                                {priceColor && <span>Colour: <strong>{priceColor}</strong>/page</span>}
                            </div>
                        )}

                        <div className="mt-6 bg-slate-50 border border-slate-200 rounded-lg p-4">
                            <h2 className="text-sm font-medium text-slate-600 text-center">Payment details</h2>
                            <div className="mt-3 text-center">
                                <p className="font-semibold text-blue-900">{printer.bankName}</p>
                                <div className="flex justify-center items-center gap-2 mt-1">
                                    <p className="text-xl sm:text-2xl text-slate-700 tracking-wider font-mono">{printer.accountNumber}</p>
                                    <button onClick={copyAccountNumber} className="p-1.5 text-slate-500 hover:bg-slate-200 rounded-md" aria-label="Copy account number">
                                        {copied ? <CheckCircleIcon className="w-5 h-5 text-green-600" /> : <CopyIcon className="w-5 h-5" />}
                                    </button>
                                </div>
                                {printer.accountName && <p className="text-sm text-slate-700 mt-1">Account name: <strong>{printer.accountName}</strong></p>}
                            </div>
                            <button onClick={openBankApp} className="mt-4 w-full flex justify-center items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
                                Pay with {printer.bankName} app <ExternalLinkIcon className="w-4 h-4" />
                            </button>
                            {bankInfo && <p className="text-xs text-center text-slate-500 mt-2" role="status">{bankInfo}</p>}
                            <p className="mt-3 text-xs text-slate-600 bg-white border border-slate-200 rounded p-2">
                                <strong>Stay safe:</strong> before you pay, check that your bank shows the account name above. Only pay the account on this page, and use your job reference (shown after you send) as the transfer description.
                            </p>
                            {recentBankChange && (
                                <p role="alert" className="mt-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded p-2">
                                    These payment details were changed in the last 3 days. If you have paid this printer before, confirm the new account with them in person before paying.
                                </p>
                            )}
                        </div>
                    </section>

                    <section className="bg-white rounded-xl shadow-lg p-6 sm:p-8">
                        {receipt ? (
                            <div className="text-center p-4 bg-green-50 text-green-800 rounded-lg border border-green-200" role="status">
                                <CheckCircleIcon className="w-12 h-12 mx-auto text-green-500" />
                                <h2 className="mt-2 text-lg font-semibold">Sent to {printer.fullName}!</h2>
                                <p className="mt-1 text-sm">{receipt.count} file(s) received.</p>
                                {receipt.message && <p className="mt-1 text-sm text-amber-700">{receipt.message}</p>}
                                <p className="mt-4 text-sm">Your job reference</p>
                                <p className="text-2xl font-mono font-bold tracking-widest text-slate-800">{receipt.reference}</p>
                                <p className="mt-2 text-xs text-slate-600">Use it as the description when you transfer, and show it when you collect your prints.</p>
                                <button onClick={() => setReceipt(null)} className="mt-4 px-4 py-2 text-sm font-medium text-blue-700 bg-blue-100 rounded-md hover:bg-blue-200">Send more files</button>
                            </div>
                        ) : !canSend ? (
                            <div className="text-center p-4 bg-amber-50 text-amber-800 rounded-lg border border-amber-200">
                                <AlertTriangleIcon className="w-8 h-8 mx-auto text-amber-500" />
                                <p className="mt-2 font-medium">{printer.acceptingJobs ? 'This printer is still setting up their account.' : 'This printer is not accepting files right now.'}</p>
                                <p className="mt-1 text-sm">Please check with the shop.</p>
                            </div>
                        ) : (
                            <form onSubmit={handleSend} className="space-y-4" noValidate>
                                <h2 className="text-lg font-semibold text-slate-800">Send files to print</h2>
                                <div>
                                    <label htmlFor="customer-name" className="block text-sm font-medium text-gray-700">Your name</label>
                                    <input id="customer-name" type="text" value={customerName} onChange={(e) => setCustomerName(e.target.value)} maxLength={LIMITS.NAME_MAX} autoComplete="name" className={inputClass} placeholder="e.g. Ada Okoro" disabled={busy} aria-invalid={Boolean(fieldErrors.customerName) || undefined} />
                                    {fieldErrors.customerName && <p className="mt-1 text-xs text-red-600">{fieldErrors.customerName}</p>}
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label htmlFor="copies" className="block text-sm font-medium text-gray-700">Copies</label>
                                        <input id="copies" type="number" min={1} max={LIMITS.MAX_COPIES} value={copies} onChange={(e) => setCopies(Math.max(1, Math.min(LIMITS.MAX_COPIES, Number(e.target.value) || 1)))} className={inputClass} disabled={busy} />
                                    </div>
                                    <fieldset>
                                        <legend className="block text-sm font-medium text-gray-700">Colour</legend>
                                        <div className="mt-2 flex gap-4 text-sm">
                                            <label className="flex items-center gap-1.5"><input type="radio" name="color" checked={colorMode === 'bw'} onChange={() => setColorMode('bw')} disabled={busy} /> B&amp;W</label>
                                            <label className="flex items-center gap-1.5"><input type="radio" name="color" checked={colorMode === 'color'} onChange={() => setColorMode('color')} disabled={busy} /> Colour</label>
                                        </div>
                                    </fieldset>
                                </div>

                                <div>
                                    <label htmlFor="notes" className="block text-sm font-medium text-gray-700">Notes for the printer <span className="text-slate-400 font-normal">(optional)</span></label>
                                    <textarea id="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={LIMITS.NOTES_MAX} className={inputClass} placeholder="e.g. pages 1–5 only, double-sided, staple" disabled={busy} />
                                </div>

                                <div>
                                    <span className="block text-sm font-medium text-gray-700">Files</span>
                                    <div
                                        onDragOver={(e) => { e.preventDefault(); if (!busy) setDragging(true); }}
                                        onDragLeave={() => setDragging(false)}
                                        onDrop={onDrop}
                                        className={`mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-dashed rounded-md transition-colors ${dragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300'}`}
                                    >
                                        <div className="space-y-1 text-center">
                                            <UploadCloudIcon className="mx-auto h-12 w-12 text-gray-400" />
                                            <div className="flex text-sm text-gray-600 justify-center">
                                                <label htmlFor="file-upload" className="relative cursor-pointer rounded-md font-medium text-blue-600 hover:text-blue-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-blue-500">
                                                    <span>Select files</span>
                                                    <input id="file-upload" type="file" className="sr-only" multiple accept={ACCEPT} onChange={onInputChange} disabled={busy} />
                                                </label>
                                                <p className="pl-1">or drag and drop</p>
                                            </div>
                                            <p className="text-xs text-gray-500">PDF, Word, Excel, PowerPoint, images or text · up to {Math.round(LIMITS.MAX_FILE_BYTES / 1024 / 1024)} MB each · {LIMITS.MAX_FILES_PER_SUBMISSION} files max</p>
                                        </div>
                                    </div>
                                </div>

                                {queue.length > 0 && (
                                    <ul className="space-y-2" aria-live="polite">
                                        {queue.map((item) => (
                                            <li key={item.key} className="p-3 bg-slate-50 rounded-md flex items-center gap-3">
                                                <span className="flex-shrink-0">
                                                    {item.status === 'uploading' && <SpinnerIcon className="w-5 h-5 text-blue-500" />}
                                                    {item.status === 'uploaded' && <CheckCircleIcon className="w-5 h-5 text-green-500" />}
                                                    {item.status === 'error' && <AlertTriangleIcon className="w-5 h-5 text-red-500" />}
                                                    {item.status === 'queued' && <UploadCloudIcon className="w-5 h-5 text-slate-400" />}
                                                </span>
                                                <span className="flex-grow min-w-0">
                                                    <span className="block text-sm font-medium text-slate-800 truncate" title={sanitizeFileName(item.file.name)}>{sanitizeFileName(item.file.name)}</span>
                                                    <span className="block text-xs text-slate-500">{formatBytes(item.file.size)}{item.status === 'uploading' ? ` · ${Math.round(item.progress * 100)}%` : ''}</span>
                                                    {item.error && <span className="block text-xs text-red-600">{item.error}</span>}
                                                </span>
                                                <button type="button" onClick={() => removeFile(item.key)} disabled={busy} className="p-1.5 text-slate-400 hover:text-red-600 rounded disabled:opacity-40" aria-label={`Remove ${sanitizeFileName(item.file.name)}`}>
                                                    <TrashIcon className="w-4 h-4" />
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}

                                <label className="flex items-start gap-3 text-xs text-slate-600">
                                    <input type="checkbox" checked={acceptedTerms} onChange={(e) => setAcceptedTerms(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600" disabled={busy} />
                                    <span>
                                        I agree to the <Link to="/terms" target="_blank" className="underline text-blue-600">Terms</Link> and understand the <Link to="/privacy" target="_blank" className="underline text-blue-600">Privacy Policy</Link>: only this printer can open my files, and they are deleted automatically within {RETENTION.JOB_HOURS} hours (up to {RETENTION.SAVED_JOB_DAYS} days if the printer keeps them for a reprint).
                                    </span>
                                </label>

                                {formError && <p role="alert" className="text-sm text-red-700 bg-red-50 p-3 rounded-md">{formError}</p>}

                                <button type="submit" disabled={busy || queue.length === 0} className="w-full flex justify-center items-center gap-2 py-3 px-4 rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-slate-400 disabled:cursor-not-allowed">
                                    {busy && <SpinnerIcon className="w-4 h-4" />}
                                    {busy ? 'Sending…' : 'Send to printer'}
                                </button>
                            </form>
                        )}
                    </section>

                    {myJobs.length > 0 && (
                        <section className="bg-white rounded-xl shadow p-6">
                            <h2 className="text-base font-semibold text-slate-800">Your recent jobs here</h2>
                            <ul className="mt-3 divide-y divide-slate-100">
                                {myJobs.map((job) => (
                                    <li key={job.id} className="py-2 flex items-center justify-between gap-3 text-sm">
                                        <span className="min-w-0">
                                            <span className="block truncate text-slate-800">{job.fileName}</span>
                                            <span className="block text-xs text-slate-500 font-mono">{job.reference}</span>
                                        </span>
                                        <StatusPill job={job} />
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}
                </div>
            </main>
            <Footer />
        </div>
    );
};

export default CustomerPage;
