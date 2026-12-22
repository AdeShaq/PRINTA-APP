import React, { useState, useEffect, useMemo, useRef } from 'react';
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
            toast.success("Customer marked as verified!");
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
            toast.success('Download complete!', { id: 'download-toast' });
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

    const JobCard: React.FC<{ job: PrintJob; isSelected: boolean; onSelect: (id: string) => void, isFirst: boolean }> = ({ job, isSelected, onSelect, isFirst }) => {
        const date = new Date(job.createdAt);
        return (
            <div ref={isFirst ? jobCardRef : null} className={`p-4 rounded-lg shadow-md flex items-start sm:items-center gap-4 transition-all ${isSelected ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-300 dark:border-blue-700 border' : 'bg-white dark:bg-slate-800'} ${job.status === 'completed' ? 'opacity-70' : ''}`}>
                <div className="flex-shrink-0 pt-1 sm:pt-0">
                    <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onSelect(job.id)}
                        className="h-5 w-5 rounded border-gray-300 dark:border-slate-600 dark:bg-slate-700 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        aria-label={`Select job ${job.fileName}`}
                    />
                </div>
                <div className="flex-grow flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0">
                    <div className="flex-grow">
                        <div className="flex items-center gap-3 mb-1 flex-wrap">
                            <p className="font-semibold text-blue-800 dark:text-blue-300 break-all">{job.fileName}</p>
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${job.jobType === 'Remote' ? 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300' : 'bg-gray-100 text-gray-800 dark:bg-slate-700 dark:text-slate-300'}`}>
                                {job.jobType || 'On-Site'}
                            </span>
                            {job.status === 'completed' ? (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300">
                                    Completed
                                </span>
                            ) : (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300">
                                    Pending
                                </span>
                            )}
                        </div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">From: <span className="font-medium">{job.customerName}</span></p>
                        <div className="flex items-center gap-x-3 gap-y-1 flex-wrap">
                            <p className="text-xs text-gray-400 dark:text-gray-500">{date.toLocaleDateString()} at {date.toLocaleTimeString()}</p>
                            {job.status === 'pending' && job.expiresAt && (
                                <p className="text-xs text-amber-600 font-medium">
                                    {getTimeRemaining(job.expiresAt)}
                                </p>
                            )}
                        </div>
                        {job.jobType === 'Remote' && (
                            <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2 text-sm">
                                <p className="text-slate-600 dark:text-slate-300"><strong className="font-medium text-slate-800 dark:text-slate-100">Description:</strong> {job.jobDescription || 'N/A'}</p>
                                <p className="text-slate-600 dark:text-slate-300"><strong className="font-medium text-slate-800 dark:text-slate-100">Pickup Time:</strong> {job.pickupTime ? new Date(job.pickupTime).toLocaleString() : 'N/A'}</p>
                                <p className="text-slate-600 dark:text-slate-300"><strong className="font-medium text-slate-800 dark:text-slate-100">Contact:</strong> {job.customerContact || 'N/A'}</p>
                                {job.status === 'pending' && (
                                    <div className="pt-2 flex flex-col gap-2">
                                        {job.verificationStatus && (job.verificationStatus === 'verified' || job.verificationStatus === "'verified'") ? (
                                            <div className="w-full px-4 py-2 text-sm font-medium text-green-700 bg-green-100 border border-green-200 rounded-md shadow-sm flex items-center justify-center gap-2 cursor-default">
                                                <CheckIcon className="w-4 h-4" />
                                                Customer Verified
                                            </div>
                                        ) : (
                                            <button
                                                onClick={() => { setVerificationJob(job); setIsVerificationModalOpen(true); }}
                                                className="w-full px-4 py-2 text-sm font-medium text-blue-700 bg-blue-100 border border-transparent rounded-md shadow-sm hover:bg-blue-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                                            >
                                                Verify Customer
                                            </button>
                                        )}
                                        <button onClick={() => handleRequestPayment(job)} className="w-full px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
                                            Request Payment
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                    <div ref={isFirst ? jobCardActionsRef : null} className="flex items-center space-x-1 sm:space-x-2 justify-end">
                        {job.status === 'pending' && (
                            <button onClick={() => handleMarkAsComplete(job.id)} className="p-2 text-green-600 dark:text-green-500 hover:bg-green-100 dark:hover:bg-green-900/40 hover:text-green-700 dark:hover:text-green-400 rounded-full transition-colors" aria-label={`Mark ${job.fileName} as complete`}>
                                <CheckIcon className="w-5 h-5" />
                            </button>
                        )}
                        <button onClick={() => handleDownload(job)} className="p-2 text-gray-600 dark:text-gray-400 hover:bg-blue-100 dark:hover:bg-slate-700 hover:text-blue-700 dark:hover:text-blue-300 rounded-full transition-colors" aria-label={`Download ${job.fileName}`}><DownloadIcon className="w-5 h-5" /></button>
                        <button onClick={() => handlePrintFile(job)} className="p-2 text-gray-600 dark:text-gray-400 hover:bg-blue-100 dark:hover:bg-slate-700 hover:text-blue-700 dark:hover:text-blue-300 rounded-full transition-colors" aria-label={`Print ${job.fileName}`}><PrintIcon className="w-5 h-5" /></button>
                        <button onClick={() => handleShare(job)} className="p-2 text-gray-600 dark:text-gray-400 hover:bg-blue-100 dark:hover:bg-slate-700 hover:text-blue-700 dark:hover:text-blue-300 rounded-full transition-colors" aria-label={`Share ${job.fileName}`}><ShareIcon className="w-5 h-5" /></button>
                        <button onClick={() => handleDelete(job)} className="p-2 text-red-500 hover:bg-red-100 dark:hover:bg-red-900/40 rounded-full transition-colors" aria-label={`Delete ${job.fileName}`}><TrashIcon className="w-5 h-5" /></button>
                    </div>
                </div>
            </div>
        )
    };

    const StatusFilter = ({ currentFilter, setFilter, counts }: { currentFilter: 'all' | 'pending' | 'completed' | 'payments'; setFilter: (filter: 'all' | 'pending' | 'completed' | 'payments') => void; counts: any }) => {
        const filters: Array<{ id: 'all' | 'pending' | 'completed' | 'payments'; label: string }> = [
            { id: 'pending', label: 'Pending' },
            { id: 'completed', label: 'Completed' },
            { id: 'all', label: 'All Jobs' },
            { id: 'payments', label: 'Remote Payments' },
        ];
        return (
            <div className="border-b border-gray-200 dark:border-slate-700">
                <nav className="-mb-px flex space-x-6" aria-label="Tabs">
                    {filters.map(filter => (
                        <button
                            key={filter.id}
                            onClick={() => setFilter(filter.id)}
                            className={`
                                ${currentFilter === filter.id
                                    ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                                    : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:border-gray-300 dark:hover:border-gray-500'
                                }
                                whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm transition-colors focus:outline-none flex items-center gap-2
                            `}
                            aria-current={currentFilter === filter.id ? 'page' : undefined}
                        >
                            {filter.label}
                            <span className={`
                                ${currentFilter === filter.id ? 'bg-blue-100 text-blue-600 dark:bg-blue-900/50 dark:text-blue-300' : 'bg-gray-100 text-gray-900 dark:bg-slate-700 dark:text-slate-200'}
                                hidden py-0.5 px-2 rounded-full text-xs font-medium sm:inline-block
                            `}>
                                {counts[filter.id]}
                            </span>
                        </button>
                    ))}
                </nav>
            </div>
        );
    };

    const renderContent = () => {
        const [appealMessage, setAppealMessage] = useState('');
        const [submittingAppeal, setSubmittingAppeal] = useState(false);

        if (dashboardLoading) {
            return <div className="min-h-screen flex items-center justify-center dark:bg-slate-900 dark:text-white">Loading...</div>;
        }

        if (!user) {
            return <Navigate to="/login" replace />;
        }

        // --- SUSPRNSION LOCK ---
        if (user.status === 'suspended') {
            const handleAppeal = async () => {
                if (!appealMessage.trim()) return toast.error("Please write a message");
                setSubmittingAppeal(true);
                try {
                    await submitAppeal(user.uid, user.fullName, appealMessage);
                    toast.success("Appeal submitted to admin.");
                    setAppealMessage('');
                } catch (e: any) {
                    toast.error("Failed to submit appeal: " + e.message);
                } finally {
                    setSubmittingAppeal(false);
                }
            };

            return (
                <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex flex-col items-center justify-center p-4">
                    <div className="max-w-md w-full bg-white dark:bg-slate-800 rounded-xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-700">
                        <div className="bg-red-600 p-6 flex flex-col items-center text-center">
                            <AlertTriangleIcon className="w-16 h-16 text-white mb-2" />
                            <h1 className="text-2xl font-bold text-white">Account Suspended</h1>
                            <p className="text-red-100 mt-2">Your access to Printa has been revoked.</p>
                        </div>
                        <div className="p-8 space-y-6">
                            <div className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed">
                                <p className="mb-4">
                                    Your account has been suspended due to a violation of our terms or a reported issue.
                                    While suspended, you cannot receive new jobs, access your dashboard, or withdraw funds.
                                </p>
                                <p>
                                    If you believe this is a mistake, you may submit an appeal below.
                                </p>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-2">
                                    Appeal Message
                                </label>
                                <textarea
                                    value={appealMessage}
                                    onChange={e => setAppealMessage(e.target.value)}
                                    placeholder="Explain why your account should be reactivated..."
                                    className="w-full px-4 py-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-red-500 h-32 resize-none"
                                />
                                <button
                                    onClick={handleAppeal}
                                    disabled={submittingAppeal || !appealMessage.trim()}
                                    className="mt-3 w-full py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {submittingAppeal ? 'Sending...' : 'Submit Appeal'}
                                </button>
                            </div>

                            <div className="pt-6 border-t border-slate-100 dark:border-slate-700">
                                <button
                                    onClick={() => signOut()}
                                    className="w-full py-2 flex items-center justify-center gap-2 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition-colors"
                                >
                                    <LogOutIcon className="w-4 h-4" /> Sign Out
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            );
        }

        if (statusFilter === 'payments') {
            const uploadedReceipts = receipts.filter(r => r.status === 'uploaded' || r.status === 'confirmed');
            return (
                <div className="space-y-4">
                    {uploadedReceipts.map(receipt => (
                        <div key={receipt.id} className="p-4 rounded-lg shadow-md bg-white dark:bg-slate-800 cursor-pointer" onClick={() => setSelectedReceipt(receipt)}>
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="font-semibold text-blue-800 dark:text-blue-300">Receipt from {receipt.customerName}</p>
                                    <p className="text-sm text-gray-600 dark:text-gray-400">Job ID: {receipt.jobId}</p>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <button onClick={(e) => { e.stopPropagation(); openReceiptFile(receipt); }} aria-label="Download receipt" className="p-2 text-blue-600 dark:text-blue-500 hover:bg-blue-100 dark:hover:bg-blue-900/40 rounded-full transition-colors">
                                        <DownloadIcon className="w-5 h-5" />
                                    </button>
                                    {receipt.status !== 'confirmed' && (
                                        <button onClick={(e) => { e.stopPropagation(); handleConfirmPayment(receipt); }} aria-label="Confirm payment" className="p-2 text-green-600 dark:text-green-500 hover:bg-green-100 dark:hover:bg-green-900/40 rounded-full transition-colors">
                                            <CheckIcon className="w-5 h-5" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            );
        }

        if (error) {
            return (
                <div className="text-center py-10 px-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg shadow-sm border border-amber-200 dark:border-amber-900/30">
                    <div className="flex justify-center items-center">
                        <AlertTriangleIcon className="h-8 w-8 text-amber-500 dark:text-amber-400" />
                    </div>
                    <h3 className="mt-4 text-xl font-semibold text-amber-800 dark:text-amber-300">Connection Error</h3>
                    <p className="mt-2 text-sm text-amber-700 dark:text-amber-400 max-w-lg mx-auto">
                        Could not load your print jobs. This may be due to a connection issue or a problem with the Appwrite project configuration.
                    </p>
                    <div className="mt-6 text-sm text-left bg-white dark:bg-slate-800 p-4 rounded-md max-w-xl mx-auto border border-slate-200 dark:border-slate-700 shadow-inner">
                        <h4 className="font-semibold text-slate-800 dark:text-slate-200">Troubleshooting Steps:</h4>
                        <ol className="list-decimal list-inside mt-2 space-y-2 text-slate-600 dark:text-slate-400">
                            <li>Ensure you have replaced the placeholder values in `services/appwrite.ts` with your actual Appwrite project credentials.</li>
                            <li>Verify that you have created a Web Platform for `localhost` (or your domain) in your Appwrite project settings.</li>
                            <li>Check that the Database, Collection, and Bucket IDs are correct and that their permissions have been set up as per the instructions.</li>
                        </ol>
                    </div>
                    <div className="mt-6">
                        <button
                            onClick={handleRetry}
                            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                        >
                            Retry Connection
                        </button>
                    </div>
                </div>
            );
        }

        if (jobs.length === 0) {
            return (
                <div className="text-center py-16 bg-white dark:bg-slate-800 rounded-lg shadow">
                    <h3 className="text-lg font-medium text-gray-900 dark:text-white">No new jobs yet</h3>
                    <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">New file requests will appear here in real-time.</p>
                </div>
            )
        }

        return (
            <>
                <div className="flex flex-col sm:flex-row items-center justify-between mb-4 px-1 gap-4">
                    <div className="relative flex items-start">
                        <div className="flex items-center h-5">
                            <input
                                id="select-all"
                                type="checkbox"
                                className="focus:ring-blue-500 h-4 w-4 text-blue-600 border-gray-300 dark:border-slate-600 dark:bg-slate-700 rounded cursor-pointer disabled:cursor-not-allowed"
                                checked={filteredAndSortedJobs.length > 0 && selectedJobs.length === filteredAndSortedJobs.length}
                                onChange={handleSelectAll}
                                disabled={filteredAndSortedJobs.length === 0}
                                aria-label="Select all visible jobs"
                            />
                        </div>
                        <div className="ml-3 text-sm">
                            <label htmlFor="select-all" className="font-medium text-gray-700 dark:text-slate-300 cursor-pointer">
                                Select All
                            </label>
                        </div>
                    </div>
                    {selectedJobs.length > 0 && (
                        <div ref={bulkActionsRef} className="flex items-center gap-2">
                            <button
                                onClick={handleBulkMarkAsComplete}
                                disabled={!selectedJobs.some(id => { const job = jobs.find(j => j.id === id); return job && job.status === 'pending'; })}
                                className="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-md shadow-sm text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:bg-gray-400 disabled:cursor-not-allowed"
                            >
                                <CheckIcon className="w-4 h-4 mr-2" />
                                Complete ({selectedJobs.filter(id => { const job = jobs.find(j => j.id === id); return job && job.status === 'pending'; }).length})
                            </button>
                            <button
                                onClick={handleBulkDelete}
                                className="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-md shadow-sm text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
                            >
                                <TrashIcon className="w-4 h-4 mr-2" />
                                Delete ({selectedJobs.length})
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
                                onSelect={handleSelectJob}
                                isFirst={index === 0}
                            />
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-16 bg-white dark:bg-slate-800 rounded-lg shadow">
                        <h3 className="text-lg font-medium text-gray-900 dark:text-white">No Matching Jobs</h3>
                        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                            {searchTerm ? `Your search for "${searchTerm}" did not match any jobs.` : `There are no ${statusFilter} jobs.`}
                        </p>
                    </div>
                )}
            </>
        )
    }

    const tourSteps = [
        { target: welcomeRef, content: 'Welcome to your Dashboard! This is where you can manage all your print jobs.' },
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
        <div className="min-h-screen bg-slate-100 dark:bg-slate-900 flex flex-col" onClick={handlePageInteraction}>
            <Header />
            <main className="flex-grow max-w-4xl mx-auto py-8 px-4 sm:px-6 lg:px-8 w-full">
                {!soundReady && (
                    <div className="bg-blue-100 dark:bg-blue-900/50 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-200 px-4 py-3 rounded-lg relative mb-6 flex items-center justify-between">
                        <div className="flex items-center">
                            <VolumeUpIcon className="w-5 h-5 mr-3" />
                            <span className="block sm:inline">Click anywhere on the page to enable sound notifications.</span>
                        </div>
                        <button onClick={(e) => { e.stopPropagation(); setSoundReady(true); }} className="p-1 rounded-full hover:bg-blue-200 dark:hover:bg-blue-800">
                            <XIcon className="w-5 h-5" />
                        </button>
                    </div>
                )}
                <div ref={welcomeRef} className="flex flex-col sm:flex-row justify-between sm:items-center mb-6 gap-4">
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
                            {printer?.status === 'verified' && (
                                <span title="Verified Printer">
                                    <CheckCircleIcon className="w-6 h-6 text-blue-500" />
                                </span>
                            )}
                        </div>
                        <p className="text-gray-600 dark:text-gray-400 mt-1">Manage all your customer tasks here.</p>
                    </div>
                    <div className="flex-shrink-0 flex items-center gap-2">
                        <button
                            ref={editProfileButtonRef}
                            onClick={() => setIsProfileModalOpen(true)}
                            disabled={!printer}
                            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm hover:bg-slate-50 dark:hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
                        >
                            <EditIcon className="w-5 h-5" />
                            Edit Profile
                        </button>
                        <button
                            ref={qrCodeButtonRef}
                            onClick={() => setIsQrModalOpen(true)}
                            disabled={!printer}
                            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
                        >
                            <QrCodeIcon className="w-5 h-5" />
                            My QR Code
                        </button>
                    </div>
                </div>

                <div ref={statusFilterRef} className="mb-6">
                    <StatusFilter currentFilter={statusFilter} setFilter={setStatusFilter} counts={jobCounts} />
                </div>

                <div className="flex flex-col sm:flex-row gap-4 mb-6">
                    <div ref={searchBarRef} className="relative flex-grow">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <SearchIcon className="h-5 w-5 text-gray-400" />
                        </div>
                        <input
                            type="search"
                            placeholder="Search by customer or file name..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="block w-full pl-10 pr-3 py-2 border border-gray-300 dark:border-slate-600 rounded-md leading-5 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-200 placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:placeholder-gray-400 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                            aria-label="Search print jobs"
                        />
                    </div>
                    <div ref={sortDropdownRef} className="flex-shrink-0">
                        <select
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value)}
                            className="block w-full sm:w-auto pl-3 pr-10 py-2 text-base border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-200 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
                            aria-label="Sort print jobs by"
                        >
                            <option value="date-desc">Newest First</option>
                            <option value="date-asc">Oldest First</option>
                            <option value="name-asc">File Name (A-Z)</option>
                            <option value="name-desc">File Name (Z-A)</option>
                        </select>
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
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4" onClick={() => setSelectedReceipt(null)}>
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