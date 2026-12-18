import React, { useState, useEffect, useMemo, useRef, useCallback, Suspense, lazy } from 'react';
import toast from 'react-hot-toast';
import Header from './Header';
import Footer from './Footer';
import { useAuth } from '../hooks/useAuth';
import {
    client, getMyProfile, listJobs, deleteJob, deleteJobs, updateJob, updateJobs,
    jobsChannel, toPrintJob, fetchJobFile, saveProfile, syncVerification,
} from '../services/appwrite';
import { saveBlob, printBlob, shareBlob, canPrintInBrowser, mimeForName } from '../services/files';
import type { PrintJob, Printer } from '../types';
import { TrashIcon, QrCodeIcon, SearchIcon, EditIcon, AlertTriangleIcon, CheckIcon } from './icons';
import JobCard, { deletionTime } from './JobCard';
import ProfileModal from './ProfileModal';
import TourGuide, { type TourStep } from './TourGuide';
import { useNewJobAlerts } from '../hooks/useNewJobAlerts';
import { friendlyAuthError } from '../services/errors';

// The QR modal pulls in jsPDF and html2canvas; load them only when needed.
const QRCodeModal = lazy(() => import('./QRCodeModal'));

type StatusFilter = 'all' | 'pending' | 'completed';
const TOUR_KEY = 'printa-tour-completed';

const DashboardPage: React.FC = () => {
    const { user, refresh, sendVerificationEmail } = useAuth();
    const [jobs, setJobs] = useState<PrintJob[]>([]);
    const [printer, setPrinter] = useState<Printer | null>(null);
    const [needsSetup, setNeedsSetup] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isQrModalOpen, setIsQrModalOpen] = useState(false);
    const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [sortBy, setSortBy] = useState('date-desc');
    const [selectedJobs, setSelectedJobs] = useState<string[]>([]);
    const [retryCount, setRetryCount] = useState(0);
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('pending');
    const [isTourOpen, setIsTourOpen] = useState(false);
    const [busyJobs, setBusyJobs] = useState<Set<string>>(new Set());
    const [now, setNow] = useState(Date.now());
    const [verifyBusy, setVerifyBusy] = useState(false);

    const welcomeRef = useRef<HTMLDivElement>(null);
    const qrCodeButtonRef = useRef<HTMLButtonElement>(null);
    const editProfileButtonRef = useRef<HTMLButtonElement>(null);
    const statusFilterRef = useRef<HTMLDivElement>(null);
    const searchBarRef = useRef<HTMLDivElement>(null);
    const sortDropdownRef = useRef<HTMLDivElement>(null);
    const jobCardRef = useRef<HTMLDivElement>(null);
    const jobCardActionsRef = useRef<HTMLDivElement>(null);
    const selectAllRef = useRef<HTMLDivElement>(null);

    const jobCounts = useMemo(() => ({
        all: jobs.length,
        pending: jobs.filter((j) => j.status === 'pending').length,
        completed: jobs.filter((j) => j.status === 'completed').length,
    }), [jobs]);

    const { permission, enable: enableAlerts, alertNewJob } = useNewJobAlerts(jobCounts.pending);
    const alertRef = useRef(alertNewJob);
    alertRef.current = alertNewJob;

    // Re-render every minute so "deletes in" labels stay current, and drop expired jobs.
    useEffect(() => {
        const t = window.setInterval(() => setNow(Date.now()), 60_000);
        return () => window.clearInterval(t);
    }, []);

    useEffect(() => {
        if (!user) return;
        let unsubscribe: (() => void) | undefined;
        let cancelled = false;

        (async () => {
            setLoading(true);
            setError(null);
            try {
                const { profile, needsMigration } = await getMyProfile(user.uid);
                if (cancelled) return;
                setPrinter(profile);
                setNeedsSetup(!profile || needsMigration);

                const initialJobs = await listJobs(user.uid);
                if (cancelled) return;
                setJobs(initialJobs);

                // Row permissions mean this channel only delivers this printer's jobs.
                unsubscribe = client.subscribe(jobsChannel(), (response) => {
                    const payload = response.payload as any;
                    if (payload?.printerId !== user.uid) return;
                    const job = toPrintJob(payload);
                    const events = response.events;
                    if (events.some((e) => e.endsWith('.create'))) {
                        setJobs((current) => (current.some((j) => j.id === job.id) ? current : [job, ...current]));
                        alertRef.current(job.customerName, job.fileName);
                    } else if (events.some((e) => e.endsWith('.update'))) {
                        setJobs((current) => current.map((j) => (j.id === job.id ? job : j)));
                    } else if (events.some((e) => e.endsWith('.delete'))) {
                        setJobs((current) => current.filter((j) => j.id !== job.id));
                    }
                });
            } catch (err) {
                if (!cancelled) setError(friendlyAuthError(err));
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();

        return () => {
            cancelled = true;
            unsubscribe?.();
        };
    }, [user, retryCount]);

    useEffect(() => {
        if (!loading && !needsSetup && !localStorage.getItem(TOUR_KEY)) setIsTourOpen(true);
    }, [loading, needsSetup]);

    const visibleJobs = useMemo(() => jobs.filter((j) => deletionTime(j) > now - 60 * 60 * 1000), [jobs, now]);

    const filteredAndSortedJobs = useMemo(() => {
        const term = searchTerm.trim().toLowerCase();
        return visibleJobs
            .filter((job) => {
                const matchesSearch = !term
                    || job.customerName.toLowerCase().includes(term)
                    || job.fileName.toLowerCase().includes(term)
                    || (job.reference ?? '').toLowerCase().includes(term);
                const matchesStatus = statusFilter === 'all' || job.status === statusFilter;
                return matchesSearch && matchesStatus;
            })
            .sort((a, b) => {
                const dateA = new Date(a.createdAt).getTime();
                const dateB = new Date(b.createdAt).getTime();
                switch (sortBy) {
                    case 'date-asc': return dateA - dateB;
                    case 'name-asc': return a.fileName.localeCompare(b.fileName);
                    case 'name-desc': return b.fileName.localeCompare(a.fileName);
                    default: return dateB - dateA;
                }
            });
    }, [visibleJobs, searchTerm, sortBy, statusFilter]);

    useEffect(() => setSelectedJobs([]), [searchTerm, sortBy, statusFilter]);

    const setBusy = (id: string, on: boolean) => setBusyJobs((prev) => {
        const next = new Set(prev);
        if (on) next.add(id); else next.delete(id);
        return next;
    });

    const patchJob = useCallback(async (job: PrintJob, patch: Partial<Pick<PrintJob, 'status' | 'paid' | 'saved'>>, success: string) => {
        setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, ...patch } : j)));
        try {
            await updateJob(job.id, patch);
            toast.success(success);
        } catch {
            setJobs((prev) => prev.map((j) => (j.id === job.id ? job : j)));
            toast.error('Could not update the job. Please try again.');
        }
    }, []);

    const withFile = useCallback(async (job: PrintJob, action: (blob: Blob) => Promise<void> | void) => {
        setBusy(job.id, true);
        try {
            const blob = await fetchJobFile(job, job.mimeType || mimeForName(job.fileName));
            await action(blob);
        } catch (err: any) {
            toast.error(err?.message || 'Could not open the file.');
        } finally {
            setBusy(job.id, false);
        }
    }, []);

    const actions = useMemo(() => ({
        onSelect: (id: string) => setSelectedJobs((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])),
        onComplete: (job: PrintJob) => patchJob(job, { status: 'completed' }, 'Job marked as completed.'),
        onTogglePaid: (job: PrintJob) => patchJob(job, { paid: !job.paid }, job.paid ? 'Marked as unpaid.' : 'Marked as paid.'),
        onToggleSaved: (job: PrintJob) => patchJob(job, { saved: !job.saved }, job.saved ? 'Job will be deleted 24 hours after upload.' : 'Job kept for up to 7 days.'),
        onDownload: (job: PrintJob) => withFile(job, (blob) => saveBlob(blob, job.fileName)),
        onPrint: (job: PrintJob) => withFile(job, async (blob) => {
            if (!canPrintInBrowser(job.fileName)) {
                saveBlob(blob, job.fileName);
                toast('This file type cannot be printed from the browser. It was downloaded: open it to print.', { icon: 'ℹ️' });
                return;
            }
            try {
                await printBlob(blob, job.fileName);
            } catch {
                saveBlob(blob, job.fileName);
                toast('Your browser blocked printing, so the file was downloaded instead.', { icon: 'ℹ️' });
            }
        }),
        onShare: (job: PrintJob) => withFile(job, async (blob) => {
            const result = await shareBlob(blob, job.fileName, `File "${job.fileName}" from ${job.customerName}`);
            if (result === 'unsupported') toast.error('Sharing files is not supported in this browser.');
        }),
        onDelete: async (job: PrintJob) => {
            if (!window.confirm(`Delete "${job.fileName}"? The customer's file will be erased. This cannot be undone.`)) return;
            setJobs((prev) => prev.filter((j) => j.id !== job.id));
            setSelectedJobs((prev) => prev.filter((id) => id !== job.id));
            try {
                await deleteJob(job);
                toast.success('Job deleted.');
            } catch {
                setJobs((prev) => (prev.some((j) => j.id === job.id) ? prev : [job, ...prev]));
                toast.error('Could not delete the job. Please try again.');
            }
        },
    }), [patchJob, withFile]);

    const handleSelectAll = () => {
        setSelectedJobs(selectedJobs.length === filteredAndSortedJobs.length ? [] : filteredAndSortedJobs.map((j) => j.id));
    };

    const selectedPending = selectedJobs.filter((id) => jobs.find((j) => j.id === id)?.status === 'pending');

    const handleBulkComplete = async () => {
        if (selectedPending.length === 0) return;
        const original = jobs;
        setJobs((prev) => prev.map((j) => (selectedPending.includes(j.id) ? { ...j, status: 'completed' } : j)));
        setSelectedJobs([]);
        try {
            await updateJobs(selectedPending, { status: 'completed' });
            toast.success(`${selectedPending.length} job(s) marked as completed.`);
        } catch (err: any) {
            setJobs(original);
            toast.error(err?.message || 'Could not update the jobs.');
            setRetryCount((c) => c + 1);
        }
    };

    const handleBulkDelete = async () => {
        if (selectedJobs.length === 0) return;
        const count = selectedJobs.length;
        if (!window.confirm(`Delete ${count} selected job(s)? Customers' files will be erased. This cannot be undone.`)) return;
        const toDelete = jobs.filter((j) => selectedJobs.includes(j.id));
        setJobs((prev) => prev.filter((j) => !selectedJobs.includes(j.id)));
        setSelectedJobs([]);
        try {
            await deleteJobs(toDelete);
            toast.success(`${count} job(s) deleted.`);
        } catch (err: any) {
            toast.error(err?.message || 'Some jobs could not be deleted.');
            setRetryCount((c) => c + 1); // reload to show what is really left
        }
    };

    const toggleAccepting = async () => {
        if (!printer) return;
        const next = !printer.acceptingJobs;
        try {
            const saved = await saveProfile({ ...printer, acceptingJobs: next });
            setPrinter(saved);
            toast.success(next ? 'You are accepting new jobs.' : 'New jobs are paused.');
        } catch (err) {
            toast.error(friendlyAuthError(err));
        }
    };

    const checkVerified = async () => {
        setVerifyBusy(true);
        try {
            const fresh = await refresh();
            if (fresh?.emailVerified) {
                await syncVerification().catch(() => {});
                setPrinter((p) => (p ? { ...p, verified: true } : p));
                toast.success('Email confirmed. Customers can now send you files.');
            } else {
                toast('Not confirmed yet. Open the link in the email we sent you.', { icon: '✉️' });
            }
        } finally {
            setVerifyBusy(false);
        }
    };

    const resendVerification = async () => {
        setVerifyBusy(true);
        try {
            await sendVerificationEmail();
            toast.success(`Confirmation email sent to ${user?.email}.`);
        } catch (err) {
            toast.error(friendlyAuthError(err));
        } finally {
            setVerifyBusy(false);
        }
    };

    const tourSteps: TourStep[] = useMemo(() => [
        { target: welcomeRef, title: 'Welcome to PRINTA', description: 'This quick tour shows the main features of your dashboard.' },
        { target: qrCodeButtonRef, title: 'Your QR code', description: 'Print this and put it on your counter. Customers scan it to send files straight to you.', placement: 'left' },
        { target: editProfileButtonRef, title: 'Your profile', description: 'Edit your business and payment details, set prices, pause new jobs, export or delete your data.', placement: 'left' },
        { target: statusFilterRef, title: 'Filter jobs', description: 'Switch between pending, completed and all jobs.', placement: 'bottom' },
        { target: searchBarRef, title: 'Search', description: "Find a job by customer name, file name or payment reference.", placement: 'bottom' },
        { target: sortDropdownRef, title: 'Sort', description: 'Sort jobs by date or file name.', placement: 'left' },
        { target: jobCardRef, title: 'Print jobs', description: 'New jobs appear here instantly. Match the reference to the customer\'s transfer description.', placement: 'bottom' },
        { target: jobCardActionsRef, title: 'Job actions', description: 'Complete, mark paid (₦), keep for 7 days, download, print, share or delete. Files delete themselves after 24 hours.', placement: 'left' },
        { target: selectAllRef, title: 'Bulk actions', description: 'Select several jobs to complete or delete them together.', placement: 'top' },
    ], []);

    const closeTour = useCallback(() => {
        setIsTourOpen(false);
        localStorage.setItem(TOUR_KEY, 'true');
    }, []);

    const renderJobs = () => {
        if (loading) return <p className="text-center text-gray-500">Loading jobs…</p>;
        if (error) {
            return (
                <div className="text-center py-10 px-4 bg-amber-50 rounded-lg shadow-sm border border-amber-200">
                    <AlertTriangleIcon className="h-8 w-8 text-amber-500 mx-auto" />
                    <h2 className="mt-4 text-xl font-semibold text-amber-800">Couldn't load your jobs</h2>
                    <p className="mt-2 text-sm text-amber-700">{error}</p>
                    <button onClick={() => setRetryCount((c) => c + 1)} className="mt-6 px-4 py-2 text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700">Try again</button>
                </div>
            );
        }
        if (visibleJobs.length === 0) {
            return (
                <div className="text-center py-16 bg-white rounded-lg shadow">
                    <h2 className="text-lg font-medium text-gray-900">No jobs yet</h2>
                    <p className="mt-1 text-sm text-gray-500">New files from customers will appear here in real time.</p>
                </div>
            );
        }
        return (
            <>
                <div className="flex flex-col sm:flex-row items-center justify-between mb-4 px-1 gap-4">
                    <label className="flex items-center gap-3 text-sm font-medium text-gray-700 cursor-pointer">
                        <input type="checkbox" className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500" checked={filteredAndSortedJobs.length > 0 && selectedJobs.length === filteredAndSortedJobs.length} onChange={handleSelectAll} disabled={filteredAndSortedJobs.length === 0} />
                        Select all
                    </label>
                    {selectedJobs.length > 0 && (
                        <div className="flex items-center gap-2 flex-wrap justify-center">
                            <button onClick={handleBulkComplete} disabled={selectedPending.length === 0} className="inline-flex items-center px-3 py-2 text-sm font-medium rounded-md text-white bg-green-600 hover:bg-green-700 disabled:bg-gray-400">
                                <CheckIcon className="w-4 h-4 mr-2" /> Complete ({selectedPending.length})
                            </button>
                            <button onClick={handleBulkDelete} className="inline-flex items-center px-3 py-2 text-sm font-medium rounded-md text-white bg-red-600 hover:bg-red-700">
                                <TrashIcon className="w-4 h-4 mr-2" /> Delete ({selectedJobs.length})
                            </button>
                        </div>
                    )}
                </div>
                {filteredAndSortedJobs.length > 0 ? (
                    <div className="space-y-4">
                        {filteredAndSortedJobs.map((job, index) => (
                            <JobCard
                                key={job.id}
                                job={job}
                                isSelected={selectedJobs.includes(job.id)}
                                busy={busyJobs.has(job.id)}
                                cardRef={index === 0 ? jobCardRef : undefined}
                                actionsRef={index === 0 ? jobCardActionsRef : undefined}
                                {...actions}
                            />
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-16 bg-white rounded-lg shadow">
                        <h2 className="text-lg font-medium text-gray-900">No matching jobs</h2>
                        <p className="mt-1 text-sm text-gray-500">{searchTerm ? `Nothing matches "${searchTerm}".` : `There are no ${statusFilter} jobs.`}</p>
                    </div>
                )}
            </>
        );
    };

    const filters: Array<{ id: StatusFilter; label: string }> = [
        { id: 'pending', label: 'Pending' },
        { id: 'completed', label: 'Completed' },
        { id: 'all', label: 'All jobs' },
    ];

    return (
        <div className="min-h-screen bg-slate-100 flex flex-col">
            <Header />
            <main className="flex-grow max-w-4xl mx-auto py-8 px-4 sm:px-6 lg:px-8 w-full">
                {user && !user.emailVerified && (
                    <div role="alert" className="mb-6 p-4 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 text-sm">
                        <p className="font-semibold">Confirm your email address</p>
                        <p className="mt-1">We sent a link to <strong>{user.email}</strong>. Customers can't send you files until you confirm it.</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                            <button onClick={checkVerified} disabled={verifyBusy} className="px-3 py-1.5 rounded-md bg-amber-600 text-white font-medium hover:bg-amber-700 disabled:opacity-60">I've confirmed it</button>
                            <button onClick={resendVerification} disabled={verifyBusy} className="px-3 py-1.5 rounded-md bg-white border border-amber-300 font-medium hover:bg-amber-100 disabled:opacity-60">Resend email</button>
                        </div>
                    </div>
                )}
                {printer && !printer.acceptingJobs && !needsSetup && (
                    <div className="mb-6 p-4 rounded-lg border border-slate-300 bg-white text-sm flex items-center justify-between gap-4">
                        <p className="text-slate-700"><strong>New jobs are paused.</strong> Customers who scan your code see that you're not accepting files.</p>
                        <button onClick={toggleAccepting} className="flex-shrink-0 px-3 py-1.5 rounded-md bg-blue-600 text-white font-medium hover:bg-blue-700">Resume</button>
                    </div>
                )}

                <div ref={welcomeRef} className="flex flex-col sm:flex-row justify-between sm:items-center mb-6 gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
                        <p className="text-gray-600 mt-1">{printer ? printer.fullName : 'Manage your customers\' print jobs.'}</p>
                    </div>
                    <div className="flex-shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        {permission === 'default' && (
                            <button onClick={enableAlerts} className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50">Enable alerts</button>
                        )}
                        {printer?.acceptingJobs && (
                            <button onClick={toggleAccepting} className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50">Pause jobs</button>
                        )}
                        <button ref={editProfileButtonRef} onClick={() => setIsProfileModalOpen(true)} disabled={!printer} className="flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50">
                            <EditIcon className="w-5 h-5" /> Edit profile
                        </button>
                        <button ref={qrCodeButtonRef} onClick={() => setIsQrModalOpen(true)} disabled={!printer || needsSetup} className="flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md shadow-sm hover:bg-blue-700 disabled:opacity-50">
                            <QrCodeIcon className="w-5 h-5" /> My QR code
                        </button>
                    </div>
                </div>

                <div ref={statusFilterRef} className="mb-6 border-b border-gray-200">
                    <nav className="-mb-px flex space-x-6 overflow-x-auto" aria-label="Job status">
                        {filters.map((f) => (
                            <button key={f.id} onClick={() => setStatusFilter(f.id)} aria-current={statusFilter === f.id ? 'page' : undefined}
                                className={`${statusFilter === f.id ? 'border-blue-500 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'} whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm flex items-center gap-2`}>
                                {f.label}
                                <span className={`${statusFilter === f.id ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-900'} hidden py-0.5 px-2 rounded-full text-xs font-medium sm:inline-block`}>{jobCounts[f.id]}</span>
                            </button>
                        ))}
                    </nav>
                </div>

                <div className="flex flex-col sm:flex-row gap-4 mb-6">
                    <div ref={searchBarRef} className="relative flex-grow">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none"><SearchIcon className="h-5 w-5 text-gray-400" /></div>
                        <input type="search" placeholder="Search by customer, file or reference…" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md bg-white text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 sm:text-sm" aria-label="Search print jobs" />
                    </div>
                    <div ref={sortDropdownRef} className="flex-shrink-0">
                        <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="block w-full sm:w-auto pl-3 pr-10 py-2 border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md" aria-label="Sort print jobs by">
                            <option value="date-desc">Newest first</option>
                            <option value="date-asc">Oldest first</option>
                            <option value="name-asc">File name (A–Z)</option>
                            <option value="name-desc">File name (Z–A)</option>
                        </select>
                    </div>
                </div>
                <div ref={selectAllRef}>{renderJobs()}</div>
            </main>

            {isQrModalOpen && printer && (
                <Suspense fallback={null}>
                    <QRCodeModal printer={printer} onClose={() => setIsQrModalOpen(false)} />
                </Suspense>
            )}
            {user && !loading && !error && (needsSetup || (isProfileModalOpen && printer)) && (
                <ProfileModal
                    printer={printer}
                    email={user.email}
                    mode={needsSetup ? 'setup' : 'edit'}
                    jobs={jobs}
                    onClose={() => setIsProfileModalOpen(false)}
                    onProfileUpdate={(p) => { setPrinter(p); setNeedsSetup(false); }}
                />
            )}
            <TourGuide isOpen={isTourOpen} onClose={closeTour} steps={tourSteps} />
            <Footer />
        </div>
    );
};

export default DashboardPage;
