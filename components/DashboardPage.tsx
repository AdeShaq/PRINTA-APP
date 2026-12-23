import React, { useState, useEffect, useMemo, useRef } from 'react';
import { AnimatedTabs } from './easy/AnimatedTabs';
import BrandBand from './BrandBand';
import Counter from './bits/Counter';
import { useNavigate, Navigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import Header from './Header';
import Footer from './Footer';
import { useAuth } from '../hooks/useAuth';
import {
    client,
    listJobs,
    deleteJob,
    deleteMultipleJobs,
    updateJobStatus,
    updateMultipleJobsStatuses,
    getJobsCollectionId,
    getReceiptsCollectionId,
    updateUserTourStatus,
    requestPayment,
    confirmPayment,
    setJobVerified,
    fetchFileBlob,
    listPrinterReceipts,
    submitAppeal
} from '../services/appwrite';
import { saveBlob, printBlob, shareBlob, canPrintInBrowser, mimeForName } from '../services/files';
import PrivateImage from './PrivateImage';
import type { PrintJob, Printer } from '../types';
import { DownloadIcon, PrintIcon, TrashIcon, QrCodeIcon, SearchIcon, EditIcon, AlertTriangleIcon, ExternalLinkIcon, CheckIcon, ShareIcon, VolumeUpIcon, XIcon, CheckCircleIcon, LogOutIcon } from './icons';
import QRCodeModal from './QRCodeModal';
import ProfileModal from './ProfileModal';
import Tour from './Tour';
import SupportButton from './SupportButton';

import RequestPaymentModal from './RequestPaymentModal';
import VerificationScannerModal from './VerificationScannerModal';

const EmptyCard: React.FC<{ title: string; body: string }> = ({ title, body }) => (
    <div className="card px-6 py-12 text-center">
        <h3 className="text-base font-medium text-slate-900 dark:text-white">{title}</h3>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">{body}</p>
    </div>
);

const DashboardPage: React.FC = () => {
    const { user, loading, signOut } = useAuth();
    const [jobs, setJobs] = useState<PrintJob[]>([]);
    const [printer, setPrinter] = useState<Printer | null>(null);
    const [dashboardLoading, setDashboardLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isQrModalOpen, setIsQrModalOpen] = useState(false);
    const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [sortBy, setSortBy] = useState('date-desc');
    const [selectedJobs, setSelectedJobs] = useState<string[]>([]);
    const [retryCount, setRetryCount] = useState(0);
    const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed' | 'payments'>('pending');
    const [isTourOpen, setIsTourOpen] = useState(false);
    const [soundReady, setSoundReady] = useState(false);
    const [receipts, setReceipts] = useState<any[]>([]);
    const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
    const [selectedJobForPayment, setSelectedJobForPayment] = useState<PrintJob | null>(null);
    const [isRequestingPayment, setIsRequestingPayment] = useState(false);
    const [selectedReceipt, setSelectedReceipt] = useState<any | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);

    const [isVerificationModalOpen, setIsVerificationModalOpen] = useState(false);
    const [verificationJob, setVerificationJob] = useState<PrintJob | null>(null);

    // Refs for tour
    const welcomeRef = useRef<any>(null);
    const qrCodeButtonRef = useRef<any>(null);
    const editProfileButtonRef = useRef<any>(null);
    const statusFilterRef = useRef<any>(null);
    const searchBarRef = useRef<any>(null);
    const sortDropdownRef = useRef<any>(null);
    const jobCardRef = useRef<any>(null);
    const jobCardActionsRef = useRef<any>(null);
    const selectAllRef = useRef<any>(null);
    const bulkActionsRef = useRef<any>(null);

    const handleRetry = () => {
        setRetryCount(c => c + 1);
        setError(null);
        setDashboardLoading(true);
    };

    const cleanupExpiredJobs = async (jobs: PrintJob[]) => {
        const now = new Date();
        const expiredJobs = jobs.filter(job => {
            if (!job.expiresAt) return false;
            const expiryDate = new Date(job.expiresAt);
            return now > expiryDate;
        });

        if (expiredJobs.length > 0) {
            try {
                await deleteMultipleJobs(expiredJobs);
                setJobs(currentJobs => currentJobs.filter(j => !expiredJobs.some(ej => ej.id === j.id)));
                toast.success(`${expiredJobs.length} expired job(s) have been removed.`, {
                    icon: '🗑️'
                });
            } catch (error) {
                console.error("Failed to delete expired jobs:", error);
                toast.error("Could not automatically clean up expired jobs.");
            }
        }
    };

    const handlePageInteraction = () => {
        if (soundReady) return;
        try {
            const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
            if (!audioContextRef.current) {
                audioContextRef.current = new AudioContext();
            }
            if (audioContextRef.current.state === 'suspended') {
                audioContextRef.current.resume();
            }
            setSoundReady(true);
        } catch (e) {
            console.error("Web Audio API is not supported in this browser.", e);
        }
    };

    const playNotificationSound = () => {
        const audioContext = audioContextRef.current;
        if (!audioContext) {
            console.warn("AudioContext not initialized. User interaction needed.");
            return;
        }
        if (audioContext.state === 'suspended') {
            audioContext.resume();
        }
        try {
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);

            // A sine wave is cleaner. Let's use a higher frequency for a more piercing sound.
            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(1500, audioContext.currentTime); // Higher pitch

            // Create a more impactful sound by having a sharp attack and a slightly longer decay
            gainNode.gain.setValueAtTime(1.0, audioContext.currentTime); // Max volume
            gainNode.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.5); // Longer decay

            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + 0.5);
        } catch (error) {
            console.error("Could not play notification sound:", error);
        }
    };

    useEffect(() => {
        if (!user) return;

        let unsubscribe: (() => void) | undefined;
        let unsubscribeReceipts: (() => void) | undefined;

        const setup = async () => {
            setDashboardLoading(true);
            try {
                setPrinter(user);
                if (user.hasSeenTour === false) {
                    setIsTourOpen(true);
                }

                const initialJobs = await listJobs(user.uid);
                setJobs(initialJobs);
                listPrinterReceipts(user.uid)
                    .then((r) => setReceipts(r.documents.map((d: any) => ({ id: d.$id, ...d }))))
                    .catch((e) => console.warn('Could not load receipts', e));
                cleanupExpiredJobs(initialJobs);

                unsubscribe = client.subscribe(getJobsCollectionId(), response => {
                    const payload = response.payload as any;
                    const eventDoc = { id: payload.$id, createdAt: payload.$createdAt, ...payload } as PrintJob;

                    if (eventDoc.printerId !== user.uid) {
                        return;
                    }

                    if (response.events.some(e => e.includes('.create'))) {
                        setJobs(currentJobs => [eventDoc, ...currentJobs]);
                        playNotificationSound();
                        const toastMessage = `New ${eventDoc.jobType === 'Remote' ? 'remote ' : ''}job from ${eventDoc.customerName}: "${eventDoc.fileName}"`;
                        toast.success(toastMessage, {
                            duration: 2000,
                            icon: '🔔',
                        });
                    }
                    if (response.events.some(e => e.includes('.update'))) {
                        setJobs(currentJobs => currentJobs.map(job => job.id === eventDoc.id ? eventDoc : job));
                    }
                    if (response.events.some(e => e.includes('.delete'))) {
                        setJobs(currentJobs => currentJobs.filter(job => job.id !== eventDoc.id));
                    }
                });

                unsubscribeReceipts = client.subscribe(getReceiptsCollectionId(), response => {
                    const payload = response.payload as any;
                    const eventDoc = { id: payload.$id, ...payload };

                    if (eventDoc.printerId !== user.uid) {
                        return;
                    }

                    if (response.events.some(e => e.includes('.create'))) {
                        setReceipts(currentReceipts => [eventDoc, ...currentReceipts]);
                    }
                    if (response.events.some(e => e.includes('.update'))) {
                        setReceipts(currentReceipts => currentReceipts.map(receipt => receipt.id === eventDoc.id ? eventDoc : receipt));
                        if (eventDoc.status === 'uploaded') {
                            playNotificationSound();
                            toast.success(`New receipt from ${eventDoc.customerName}`, {
                                duration: 2000,
                                icon: '💰',
                            });
                        }
                    }
                });

            } catch (err: any) {
                setError(err.message || 'An unknown error occurred.');
            } finally {
                setDashboardLoading(false);
            }
        };

        setup();

        return () => {
            unsubscribe?.();
            unsubscribeReceipts?.();
        };
    }, [user, retryCount]);

    const jobCounts = useMemo(() => {
        return {
            all: jobs.length,
            pending: jobs.filter(j => j.status === 'pending').length,
            completed: jobs.filter(j => j.status === 'completed').length,
            payments: receipts.filter(r => r.status === 'uploaded').length,
        };
    }, [jobs, receipts]);

    const notificationTimeoutIds = useRef<NodeJS.Timeout[]>([]);

    useEffect(() => {
        // Clear previous timeouts
        notificationTimeoutIds.current.forEach(timeoutId => clearTimeout(timeoutId));
        notificationTimeoutIds.current = [];

        jobs.forEach(job => {
            if (job.jobType === 'Remote' && job.pickupTime) {
                const pickupDate = new Date(job.pickupTime);
                const now = new Date();

                if (pickupDate > now) {
                    const timeToPickup = pickupDate.getTime() - now.getTime();
                    const timeoutId = setTimeout(() => {
                        const showNotification = () => {
                            new Notification('Pickup Time Reminder', {
                                body: `A job for ${job.customerName} is scheduled for pickup now.`,
                                tag: `pickup-reminder-${job.id}`,
                                silent: false,
                                vibrate: [200, 100, 200],
                                requireInteraction: true
                            } as any);
                            playNotificationSound();
                        };

                        if (Notification.permission === 'granted') {
                            showNotification();
                        } else if (Notification.permission !== 'denied') {
                            Notification.requestPermission().then(permission => {
                                if (permission === 'granted') {
                                    showNotification();
                                }
                            });
                        }
                    }, timeToPickup);
                    notificationTimeoutIds.current.push(timeoutId);
                }
            }
        });

        return () => {
            notificationTimeoutIds.current.forEach(timeoutId => clearTimeout(timeoutId));
        };
    }, [jobs]);

    const filteredAndSortedJobs = useMemo(() => {
        return jobs
            .filter(job => {
                const matchesSearch = job.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    job.fileName.toLowerCase().includes(searchTerm.toLowerCase());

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
                    case 'date-desc': default: return dateB - dateA;
                }
            });
    }, [jobs, searchTerm, sortBy, statusFilter]);

    useEffect(() => {
        setSelectedJobs([]);
    }, [searchTerm, sortBy, statusFilter]);

    const handleSelectJob = (jobId: string) => {
        setSelectedJobs(prev => prev.includes(jobId) ? prev.filter(id => id !== jobId) : [...prev, jobId]);
    };

    const handleSelectAll = () => {
        if (selectedJobs.length === filteredAndSortedJobs.length) {
            setSelectedJobs([]);
        } else {
            setSelectedJobs(filteredAndSortedJobs.map(job => job.id));
        }
    };

    const handleMarkAsComplete = async (jobId: string) => {
        const originalJobs = [...jobs];
        setJobs(prevJobs => prevJobs.map(j => j.id === jobId ? { ...j, status: 'completed' } : j));
        try {
            await updateJobStatus(jobId, 'completed');
        } catch (error) {
            setJobs(originalJobs);
            toast.error('Could not update job status.');
        }
    };

    const handleBulkMarkAsComplete = async () => {
        if (selectedJobs.length === 0) return;
        const jobsToUpdate = jobs.filter(job => selectedJobs.includes(job.id) && job.status === 'pending');
        if (jobsToUpdate.length === 0) return;

        const idsToUpdate = jobsToUpdate.map(j => j.id);
        const originalJobs = [...jobs];
        setJobs(prevJobs => prevJobs.map(job => idsToUpdate.includes(job.id) ? { ...job, status: 'completed' } : job));
        setSelectedJobs([]);
        try {
            await updateMultipleJobsStatuses(idsToUpdate, 'completed');
        } catch (error) {
            setJobs(originalJobs);
            toast.error('Could not update all job statuses.');
        }
    };

    const handleBulkDelete = async () => {
        if (selectedJobs.length === 0) return;
        if (window.confirm(`Are you sure you want to delete ${selectedJobs.length} selected job(s)?`)) {
            const originalJobs = [...jobs];
            const jobsToDelete = jobs.filter(job => selectedJobs.includes(job.id));
            setJobs(prevJobs => prevJobs.filter(job => !selectedJobs.includes(job.id)));
            setSelectedJobs([]);
            try {
                await deleteMultipleJobs(jobsToDelete);
            } catch (error) {
                setJobs(originalJobs);
                toast.error('Could not delete all selected jobs.');
            }
        }
    };

    const handleVerificationSuccess = async () => {
        if (!verificationJob) return;

        // Optimistic update
        const originalJobs = [...jobs];
        setJobs(prevJobs => prevJobs.map(j => j.id === verificationJob.id ? { ...j, verificationStatus: 'verified' } : j));

        try {
            await setJobVerified(verificationJob.id);
            toast.success("Customer verified");
        } catch (error: any) {
            console.error("Verification update failed:", error);
            setJobs(originalJobs);
            toast.error(`Verification failed: ${error.message || 'Unknown error'}`);
        }
    };

    const handleDelete = async (job: PrintJob) => {
        if (window.confirm('Are you sure you want to delete this print job?')) {
            const originalJobs = [...jobs];
            setJobs(prevJobs => prevJobs.filter(j => j.id !== job.id));
            setSelectedJobs(prev => prev.filter(id => id !== job.id));
            try {
                await deleteJob(job);
            } catch (error) {
                setJobs(originalJobs);
                toast.error('Could not delete job.');
            }
        }
    };

    // Files are private: fetch them with a short-lived token, then work on a same-origin
    // blob. (Printing a cross-origin URL in a frame is blocked by browsers.)
    const loadJobFile = (job: PrintJob) => fetchFileBlob(job.fileId, job.mimeType || mimeForName(job.fileName));

    const handleDownload = async (job: PrintJob) => {
        try {
            toast.loading('Downloading file...', { id: 'download-toast' });
            saveBlob(await loadJobFile(job), job.fileName);
            toast.success('Downloaded', { id: 'download-toast' });
        } catch (error: any) {
            console.error('Download failed:', error);
            toast.error(error?.message || 'Could not download file.', { id: 'download-toast' });
        }
    };

    const handlePrintFile = async (job: PrintJob) => {
        try {
            toast.loading('Preparing file...', { id: 'print-toast' });
            const blob = await loadJobFile(job);
            toast.dismiss('print-toast');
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
        } catch (error: any) {
            toast.error(error?.message || 'Could not open the file.', { id: 'print-toast' });
        }
    };

    const handleShare = async (job: PrintJob) => {
        try {
            const result = await shareBlob(await loadJobFile(job), job.fileName, `Print Job: ${job.fileName}`);
            if (result === 'unsupported') toast.error('Sharing files is not supported in this browser.');
        } catch {
            toast.error('Could not share the file.');
        }
    };

    const openReceiptFile = async (receipt: any) => {
        if (!receipt.fileId) {
            toast.error('This receipt image has expired.');
            return;
        }
        try {
            const blob = await fetchFileBlob(receipt.fileId);
            saveBlob(blob, `receipt-${receipt.customerName || receipt.id}.${blob.type.includes('pdf') ? 'pdf' : 'jpg'}`);
        } catch (error: any) {
            toast.error(error?.message || 'Could not open the receipt.');
        }
    };

    const handleConfirmPayment = async (receipt: any) => {
        try {
            await confirmPayment(receipt.id);
            setReceipts(current => current.map(r => r.id === receipt.id ? { ...r, status: 'confirmed' } : r));
            toast.success('Payment confirmed.');
        } catch (error: any) {
            toast.error(error?.message || 'Could not confirm the payment.');
        }
    };

    const handleRequestPayment = (job: PrintJob) => {
        setSelectedJobForPayment(job);
        setIsPaymentModalOpen(true);
    };

    const submitPaymentRequest = async (amount: number) => {
        if (!user || !selectedJobForPayment) return;
        setIsRequestingPayment(true);
        try {
            await requestPayment(selectedJobForPayment.id, user.uid, selectedJobForPayment.customerName, selectedJobForPayment.customerId ?? '', amount, user.fullName);
            toast.success(`Payment request sent to ${selectedJobForPayment.customerName}.`, { duration: 2000 });
            setIsPaymentModalOpen(false);
        } catch (error) {
            toast.error('Could not request payment. Please check your Appwrite setup.', { duration: 2000 });
        } finally {
            setIsRequestingPayment(false);
        }
    };

    const getTimeRemaining = (expiryDate: string): string => {
        const diff = new Date(expiryDate).getTime() - new Date().getTime();
        if (diff <= 0) return "Expired";
        const hours = Math.floor(diff / (1000 * 60 * 60));
        if (hours > 0) return `Expires in ~${hours}h`;
        const minutes = Math.floor(diff / (1000 * 60));
        if (minutes > 0) return `Expires in ${minutes}m`;
        return "Expires soon";
    };

    const iconBtn = 'btn btn-ghost btn-icon text-slate-500 dark:text-slate-400';

    // One job in the queue: a file sheet, who sent it, and what you can do with it.
    const JobCard: React.FC<{ job: PrintJob; isSelected: boolean; onSelect: (id: string) => void, isFirst: boolean }> = ({ job, isSelected, onSelect, isFirst }) => {
        const date = new Date(job.createdAt);
        const ext = (job.fileName.split('.').pop() || '').slice(0, 4).toUpperCase();
        const verified = job.verificationStatus === 'verified' || job.verificationStatus === "'verified'";
        const done = job.status === 'completed';
        return (
            <li ref={isFirst ? jobCardRef : null} className={`px-4 py-4 flex items-start gap-3 transition-colors ${isSelected ? 'bg-blue-50/70 dark:bg-blue-900/15' : ''}`}>
                <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onSelect(job.id)}
                    className="mt-3 h-4 w-4 shrink-0 rounded border-slate-300 dark:border-slate-600 dark:bg-slate-700 text-blue-600 focus:ring-blue-500 cursor-pointer"
                    aria-label={`Select job ${job.fileName}`}
                />
                <span className={`grid place-items-center w-8 h-10 shrink-0 rounded-[4px] border text-[8px] font-mono font-medium ${done ? 'border-border bg-surface-raised text-slate-400 dark:border-slate-700 dark:bg-slate-800' : 'border-border bg-surface text-slate-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-400'}`} aria-hidden="true">{ext}</span>
                <div className="flex-grow min-w-0">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                        <div className="min-w-0 flex-grow">
                            <p className={`text-sm font-medium break-all ${done ? 'text-slate-500 dark:text-slate-400' : 'text-slate-900 dark:text-white'}`}>{job.fileName}</p>
                            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                                <span className="flex items-center gap-1.5"><span className={`dot ${done ? 'bg-green-500' : 'bg-amber-500'}`} />{done ? 'Completed' : 'Pending'}</span>
                                <span aria-hidden="true">·</span>
                                <span>{job.customerName}</span>
                                {job.jobType === 'Remote' && <><span aria-hidden="true">·</span><span className="chip h-5">Remote</span></>}
                                <span aria-hidden="true">·</span>
                                <time className="num" dateTime={date.toISOString()}>{date.toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</time>
                                {job.status === 'pending' && job.expiresAt && <><span aria-hidden="true">·</span><span>{getTimeRemaining(job.expiresAt)}</span></>}
                            </p>
                        </div>
                        <div ref={isFirst ? jobCardActionsRef : null} className="flex items-center gap-0.5 -mr-2 shrink-0">
                            {job.status === 'pending' && (
                                <button onClick={() => handleMarkAsComplete(job.id)} className="btn btn-secondary btn-sm mr-1" aria-label={`Mark ${job.fileName} as complete`}>
                                    <CheckIcon className="w-4 h-4" /> Done
                                </button>
                            )}
                            <button onClick={() => handleDownload(job)} className={iconBtn} aria-label={`Download ${job.fileName}`}><DownloadIcon className="w-[18px] h-[18px]" /></button>
                            <button onClick={() => handlePrintFile(job)} className={iconBtn} aria-label={`Print ${job.fileName}`}><PrintIcon className="w-[18px] h-[18px]" /></button>
                            <button onClick={() => handleShare(job)} className={iconBtn} aria-label={`Share ${job.fileName}`}><ShareIcon className="w-[18px] h-[18px]" /></button>
                            <button onClick={() => handleDelete(job)} className={`${iconBtn} hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 dark:hover:text-red-400`} aria-label={`Delete ${job.fileName}`}><TrashIcon className="w-[18px] h-[18px]" /></button>
                        </div>
                    </div>
                    {job.jobType === 'Remote' && (
                        <div className="mt-3 rounded-xl bg-surface-raised dark:bg-slate-900/60 p-3">
                            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
                                <div className="sm:col-span-3"><dt className="text-xs text-slate-500 dark:text-slate-400">Instructions</dt><dd className="text-slate-800 dark:text-slate-200">{job.jobDescription || 'None'}</dd></div>
                                <div><dt className="text-xs text-slate-500 dark:text-slate-400">Pickup</dt><dd className="text-slate-800 dark:text-slate-200 num">{job.pickupTime ? new Date(job.pickupTime).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'Not set'}</dd></div>
                                <div><dt className="text-xs text-slate-500 dark:text-slate-400">Phone</dt><dd className="text-slate-800 dark:text-slate-200 num">{job.customerContact ? <a href={`tel:${job.customerContact}`} className="underline underline-offset-2">{job.customerContact}</a> : 'Not given'}</dd></div>
                                <div><dt className="text-xs text-slate-500 dark:text-slate-400">Identity</dt><dd className={verified ? 'text-green-700 dark:text-green-400' : 'text-slate-800 dark:text-slate-200'}>{verified ? 'Verified' : 'Not verified yet'}</dd></div>
                            </dl>
                            {job.status === 'pending' && (
                                <div className="mt-3 flex flex-wrap gap-2">
                                    {verified ? (
                                        <span className="btn btn-sm bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400 cursor-default"><CheckIcon className="w-4 h-4" /> Customer Verified</span>
                                    ) : (
                                        <button onClick={() => { setVerificationJob(job); setIsVerificationModalOpen(true); }} className="btn btn-secondary btn-sm">Verify Customer</button>
                                    )}
                                    <button onClick={() => handleRequestPayment(job)} className="btn btn-primary btn-sm">Request Payment</button>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </li>
        )
    };

    const StatusFilter = ({ currentFilter, setFilter, counts }: { currentFilter: 'all' | 'pending' | 'completed' | 'payments'; setFilter: (filter: 'all' | 'pending' | 'completed' | 'payments') => void; counts: any }) => (
        <AnimatedTabs
            tabs={[
                { id: 'pending', label: 'Pending', badge: counts.pending || undefined },
                { id: 'completed', label: 'Completed', badge: counts.completed || undefined },
                { id: 'all', label: 'All jobs', badge: counts.all || undefined },
                { id: 'payments', label: 'Remote Payments', badge: counts.payments || undefined },
            ]}
            activeTab={currentFilter}
            onChange={(id) => setFilter(id as 'all' | 'pending' | 'completed' | 'payments')}
            renderContent={false}
            tabsContainerClassName="max-w-full overflow-x-auto"
        />
    );

    const renderContent = () => {
        const [appealMessage, setAppealMessage] = useState('');
        const [submittingAppeal, setSubmittingAppeal] = useState(false);

        if (dashboardLoading) {
            return <p className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">Loading</p>;
        }

        if (!user) {
            return <Navigate to="/login" replace />;
        }

        // --- SUSPRNSION LOCK ---
        if (user.status === 'suspended') {
            const handleAppeal = async () => {
                if (!appealMessage.trim()) return toast.error("Write a short message first");
                setSubmittingAppeal(true);
                try {
                    await submitAppeal(user.uid, user.fullName, appealMessage);
                    toast.success("Appeal sent to the PRINTA team");
                    setAppealMessage('');
                } catch (e: any) {
                    toast.error("Failed to submit appeal: " + e.message);
                } finally {
                    setSubmittingAppeal(false);
                }
            };

            return (
                <div className="min-h-screen flex flex-col items-center justify-center p-4">
                    <div className="card max-w-md w-full p-8">
                        <span className="grid place-items-center w-10 h-10 rounded-full bg-red-50 dark:bg-red-900/30"><AlertTriangleIcon className="w-5 h-5 text-red-600 dark:text-red-400" /></span>
                        <h1 className="mt-4 text-xl font-semibold text-slate-900 dark:text-white">Your account is suspended</h1>
                        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                            Customers can't send you files while your account is suspended. If you think this is a mistake, tell us why below and an admin will review it.
                        </p>
                        <label htmlFor="appeal" className="label mt-6">Your appeal</label>
                        <textarea
                            id="appeal"
                            value={appealMessage}
                            onChange={e => setAppealMessage(e.target.value)}
                            placeholder="Explain what happened"
                            rows={5}
                            className="field resize-none"
                        />
                        <button onClick={handleAppeal} disabled={submittingAppeal || !appealMessage.trim()} className="btn btn-primary w-full mt-3">
                            {submittingAppeal ? 'Sending…' : 'Submit Appeal'}
                        </button>
                        <button onClick={() => signOut()} className="btn btn-ghost w-full mt-2">
                            <LogOutIcon className="w-4 h-4" /> Sign out
                        </button>
                    </div>
                </div>
            );
        }

        if (statusFilter === 'payments') {
            const uploadedReceipts = receipts.filter(r => r.status === 'uploaded' || r.status === 'confirmed');
            if (uploadedReceipts.length === 0) {
                return <EmptyCard title="No receipts yet" body="When a remote customer uploads a payment receipt, it shows up here." />;
            }
            return (
                <ul className="card divide-y divide-slate-100 dark:divide-slate-700/70 overflow-hidden">
                    {uploadedReceipts.map(receipt => (
                        <li key={receipt.id} className="flex items-center justify-between gap-3 px-4 h-16 cursor-pointer hover:bg-surface-hover dark:hover:bg-slate-700/40 transition-colors" onClick={() => setSelectedReceipt(receipt)}>
                            <div className="min-w-0">
                                <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{receipt.customerName}</p>
                                <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                    <span className={`dot ${receipt.status === 'confirmed' ? 'bg-green-500' : 'bg-blue-500'}`} />
                                    {receipt.status === 'confirmed' ? 'Confirmed' : 'Receipt uploaded, check your bank'}
                                    {typeof receipt.amount === 'number' && <><span aria-hidden="true">·</span><span className="num">₦{receipt.amount.toLocaleString('en-NG')}</span></>}
                                </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                                <button onClick={(e) => { e.stopPropagation(); openReceiptFile(receipt); }} aria-label="Download receipt" className={iconBtn}>
                                    <DownloadIcon className="w-[18px] h-[18px]" />
                                </button>
                                {receipt.status !== 'confirmed' && (
                                    <button onClick={(e) => { e.stopPropagation(); handleConfirmPayment(receipt); }} aria-label="Confirm payment" className="btn btn-secondary btn-sm">
                                        <CheckIcon className="w-4 h-4" /> Confirm
                                    </button>
                                )}
                            </div>
                        </li>
                    ))}
                </ul>
            );
        }

        if (error) {
            return (
                <div className="card px-6 py-10 text-center">
                    <AlertTriangleIcon className="mx-auto h-6 w-6 text-amber-500" />
                    <h3 className="mt-3 text-base font-medium text-slate-900 dark:text-white">Couldn't load your jobs</h3>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Check your connection, then try again.</p>
                    <button onClick={handleRetry} className="btn btn-primary mt-5">Try again</button>
                </div>
            );
        }

        if (jobs.length === 0) {
            return <EmptyCard title="No jobs yet" body="When a customer sends you a file it appears here straight away. Share your QR code to get started." />
        }

        return (
            <>
                <div className="flex items-center justify-between gap-4 mb-3 min-h-[32px] px-1">
                    <label htmlFor="select-all" className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300 cursor-pointer">
                        <input
                            id="select-all"
                            type="checkbox"
                            className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 dark:bg-slate-700 text-blue-600 focus:ring-blue-500 cursor-pointer disabled:cursor-not-allowed"
                            checked={filteredAndSortedJobs.length > 0 && selectedJobs.length === filteredAndSortedJobs.length}
                            onChange={handleSelectAll}
                            disabled={filteredAndSortedJobs.length === 0}
                            aria-label="Select all visible jobs"
                        />
                        {selectedJobs.length > 0 ? <span className="num">{selectedJobs.length} selected</span> : 'Select all'}
                    </label>
                    {selectedJobs.length > 0 && (
                        <div ref={bulkActionsRef} className="flex items-center gap-2 animate-enter">
                            <button
                                onClick={handleBulkMarkAsComplete}
                                disabled={!selectedJobs.some(id => { const job = jobs.find(j => j.id === id); return job && job.status === 'pending'; })}
                                className="btn btn-secondary btn-sm"
                            >
                                <CheckIcon className="w-4 h-4" />
                                Mark done
                            </button>
                            <button onClick={handleBulkDelete} className="btn btn-sm text-red-700 bg-red-50 hover:bg-red-100 dark:text-red-300 dark:bg-red-900/20 dark:hover:bg-red-900/30">
                                <TrashIcon className="w-4 h-4" />
                                Delete <span className="num">({selectedJobs.length})</span>
                            </button>
                        </div>
                    )}
                </div>
                {filteredAndSortedJobs.length > 0 ? (
                    <ul className="card divide-y divide-slate-100 dark:divide-slate-700/70 overflow-hidden">
                        {filteredAndSortedJobs.map((job, index) => (
                            <JobCard
                                key={job.id}
                                job={job}
                                isSelected={selectedJobs.includes(job.id)}
                                onSelect={handleSelectJob}
                                isFirst={index === 0}
                            />
                        ))}
                    </ul>
                ) : (
                    <EmptyCard title="No matching jobs" body={searchTerm ? `Nothing matches "${searchTerm}".` : `There are no ${statusFilter} jobs.`} />
                )}
            </>
        )
    }

    const tourSteps = [
        { target: welcomeRef, content: 'This is your print queue. New files from customers appear here.' },
        { target: qrCodeButtonRef, content: 'Click here to display your unique QR code. Customers can scan this to send you files directly.' },
        { target: editProfileButtonRef, content: 'You can update your profile information, including payment details, at any time.' },
        { target: statusFilterRef, content: 'Filter your jobs by status to keep things organized. You can view pending, completed, or all jobs.' },
        { target: searchBarRef, content: 'Quickly find a specific job by searching for the customer\'s name or the filename.' },
        { target: sortDropdownRef, content: 'Sort your jobs by date or filename to find what you need faster.' },
        { target: jobCardRef, content: 'Each new job appears as a card with all the details you need.' },
        { target: jobCardActionsRef, content: 'From here, you can complete, download, print, or delete a job.' },
        { target: selectAllRef, content: 'You can select multiple jobs to perform bulk actions, like marking several as complete or deleting them.' },
        { target: bulkActionsRef, content: 'Once you have jobs selected, these bulk action buttons will appear.' },
    ];

    return (
        <div className="min-h-screen flex flex-col" onClick={handlePageInteraction}>
            <BrandBand as="div" fade="bottom" intensity={0.38}>
                <Header onInk />
                <div ref={welcomeRef} className="max-w-5xl mx-auto px-4 sm:px-8 pt-6 pb-10">
                    <div className="flex flex-col sm:flex-row justify-between sm:items-end gap-5">
                        <div className="min-w-0">
                            <p className="text-sm text-slate-400">Print queue</p>
                            <h1 className="mt-1 text-[32px] sm:text-[40px] leading-tight font-semibold tracking-tight text-white flex items-center gap-2">
                                <span className="truncate">{printer?.fullName || 'Your shop'}</span>
                                {printer?.status === 'verified' && (
                                    <span title="Verified by PRINTA" className="inline-flex shrink-0"><CheckCircleIcon className="w-6 h-6 text-blue-300" /><span className="sr-only">Verified</span></span>
                                )}
                            </h1>
                            {printer?.printerCode && <p className="mt-1 text-sm text-slate-400">Customer code <span className="font-mono text-white tracking-wider">{printer.printerCode.replace(/^PRNTA-/, '')}</span></p>}
                        </div>
                        <div className="flex-shrink-0 flex items-center gap-2">
                            <button ref={editProfileButtonRef} onClick={() => setIsProfileModalOpen(true)} disabled={!printer} className="btn btn-on-ink">
                                <EditIcon className="w-4 h-4" />
                                Edit Profile
                            </button>
                            <button ref={qrCodeButtonRef} onClick={() => setIsQrModalOpen(true)} disabled={!printer} className="btn btn-primary">
                                <QrCodeIcon className="w-4 h-4" />
                                My QR Code
                            </button>
                        </div>
                    </div>
                    <dl className="mt-8 grid grid-cols-3 gap-px rounded-2xl overflow-hidden border border-ink-line bg-ink-line">
                        {[
                            { label: 'Waiting to print', value: jobCounts.pending, accent: true },
                            { label: 'Done', value: jobCounts.completed, accent: false },
                            { label: 'Receipts to check', value: jobCounts.payments, accent: false },
                        ].map((st) => (
                            <div key={st.label} className="bg-ink-2/90 backdrop-blur px-4 sm:px-6 py-4">
                                <dt className="text-xs sm:text-sm text-slate-400">{st.label}</dt>
                                <dd className={`mt-1 h-9 flex items-center text-[28px] sm:text-[32px] font-semibold num ${st.accent ? 'text-blue-300' : 'text-white'}`}>
                                    <Counter value={st.value} fontSize={30} fontWeight={600} tabular intro={false} />
                                </dd>
                            </div>
                        ))}
                    </dl>
                </div>
            </BrandBand>
            <main className="flex-grow max-w-5xl mx-auto py-8 px-4 sm:px-8 w-full">
                {!soundReady && (
                    <div className="mb-6 flex items-center justify-between gap-3 h-11 pl-3 pr-1 rounded-lg bg-blue-100/70 text-blue-900 text-sm dark:bg-blue-900/30 dark:text-blue-200">
                        <span className="flex items-center gap-2"><VolumeUpIcon className="w-[18px] h-[18px]" /> Click anywhere to turn on the new-job sound</span>
                        <button onClick={(e) => { e.stopPropagation(); setSoundReady(true); }} className="btn btn-ghost btn-icon text-blue-800 dark:text-blue-200" aria-label="Dismiss">
                            <XIcon className="w-4 h-4" />
                        </button>
                    </div>
                )}

                <div className="flex flex-col lg:flex-row lg:items-center gap-3 mb-6">
                    <div ref={statusFilterRef} className="min-w-0">
                        <StatusFilter currentFilter={statusFilter} setFilter={setStatusFilter} counts={jobCounts} />
                    </div>
                    <div className="flex gap-2 lg:ml-auto">
                        <div ref={searchBarRef} className="relative flex-grow lg:w-64">
                            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                            <input
                                type="search"
                                placeholder="Search"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="field pl-9"
                                aria-label="Search by customer or file name"
                            />
                        </div>
                        <div ref={sortDropdownRef} className="flex-shrink-0">
                            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="field w-auto pr-8" aria-label="Sort print jobs by">
                                <option value="date-desc">Newest first</option>
                                <option value="date-asc">Oldest first</option>
                                <option value="name-asc">Name A to Z</option>
                                <option value="name-desc">Name Z to A</option>
                            </select>
                        </div>
                    </div>
                </div>
                <div ref={selectAllRef}>
                    {renderContent()}
                </div>

            </main>
            {isQrModalOpen && printer && <QRCodeModal printer={printer} onClose={() => setIsQrModalOpen(false)} />}
            {isProfileModalOpen && printer && <ProfileModal printer={printer} onClose={() => setIsProfileModalOpen(false)} onProfileUpdate={setPrinter} />}
            <Tour
                isOpen={isTourOpen}
                onClose={() => {
                    setIsTourOpen(false);
                    if (user) {
                        updateUserTourStatus(user.uid, true);
                        setPrinter(p => p ? { ...p, hasSeenTour: true } : null);
                    }
                }}
                steps={tourSteps}
            />
            {isPaymentModalOpen && selectedJobForPayment && (
                <RequestPaymentModal
                    isOpen={isPaymentModalOpen}
                    onClose={() => setIsPaymentModalOpen(false)}
                    onSubmit={submitPaymentRequest}
                    customerName={selectedJobForPayment.customerName}
                    isLoading={isRequestingPayment}
                />
            )}
            {isVerificationModalOpen && verificationJob && (
                <VerificationScannerModal
                    isOpen={isVerificationModalOpen}
                    onClose={() => setIsVerificationModalOpen(false)}
                    onVerify={handleVerificationSuccess}
                    job={verificationJob}
                />
            )}
            {selectedReceipt && (
                <div className="fixed inset-0 bg-slate-900/80 flex items-center justify-center z-50 p-4" role="dialog" aria-label="Receipt" onClick={() => setSelectedReceipt(null)}>
                    {selectedReceipt.fileId
                        ? <PrivateImage fileId={selectedReceipt.fileId} alt="Receipt Preview" className="max-h-[90vh] max-w-[90vw] object-contain" />
                        : <p className="text-white">This receipt image has expired.</p>}
                </div>
            )}
            <SupportButton />
            <Footer />
        </div>
    );
};

export default DashboardPage;