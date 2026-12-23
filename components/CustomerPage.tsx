import React, { useState, useEffect, ChangeEvent, useMemo } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getPublicPrinter, uploadFileToStorage, createJobDocument, ensureCustomerSession, ApiError } from '../services/appwrite';
import { checkFileBeforeUpload, RETENTION } from '../shared/validation.js';
import { Link } from 'react-router-dom';
import { addScannedPrinter, addFileToHistory } from '../services/history';
import type { Printer } from '../types';
import { ArrowLeftIcon, CopyIcon, CheckIcon, UploadCloudIcon, CheckCircleIcon, ExternalLinkIcon, SpinnerIcon, AlertTriangleIcon, RefreshCwIcon, UserIcon, FileTextIcon, HistoryIcon, PhoneIcon, VolumeUpIcon, XIcon } from './icons';
import { findBank } from '../services/bankInfo';
import { client, getReceiptsCollectionId, databases, APPWRITE_DATABASE_ID, JOBS_COLLECTION_ID } from '../services/appwrite';
import { Query } from 'appwrite';
import { getCustomerId } from '../services/history';
import Footer from './Footer';
import PillNav from './PillNav';
import ThemeToggleButton from './ThemeToggleButton';
import IdentityVerificationStep from './IdentityVerificationStep';
import RubberSegment from './bits/RubberSegment';
import FoldSend from './bits/FoldSend';
import { DrawCheckbox } from './easy/DrawCheckbox';
import { useTheme } from '../hooks/useTheme';
import { formatBytes } from '../services/files';

interface UploadableFile {
    id: string;
    file: File;
    status: 'pending' | 'uploading' | 'success' | 'error';
    errorMessage?: string;
    progress: number;
}

const CustomerPage: React.FC = () => {
    const { printerId } = useParams<{ printerId: string }>();
    const location = useLocation();
    const navigate = useNavigate();
    const [soundReady, setSoundReady] = useState(false);
    const audioContextRef = React.useRef<AudioContext | null>(null);
    const [printer, setPrinter] = useState<Printer | null>(null);
    const [customerName, setCustomerName] = useState('');
    const [jobType, setJobType] = useState<'On-Site' | 'Remote'>('On-Site');
    const [jobDescription, setJobDescription] = useState('');
    const [pickupTime, setPickupTime] = useState('');
    const [customerContact, setCustomerContact] = useState('');
    const [createdJobIds, setCreatedJobIds] = useState<string[]>([]);
    const [acceptedTerms, setAcceptedTerms] = useState(false);

    const [uploadableFiles, setUploadableFiles] = useState<UploadableFile[]>([]);
    const [isUploading, setIsUploading] = useState(false);

    const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
    const [selectedFile, setSelectedFile] = useState<UploadableFile | null>(null);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isConfigError, setIsConfigError] = useState(false);
    const [bankRedirectInfo, setBankRedirectInfo] = useState<string | null>(null);

    const [sent, setSent] = useState(false);
    const [dragOver, setDragOver] = useState(false);
    const [copied, setCopied] = useState(false);
    const { theme } = useTheme();

    const [totalBytes, setTotalBytes] = useState(0);
    const [uploadedBytes, setUploadedBytes] = useState(0);

    const uploadCompleted = useMemo(() => uploadableFiles.length > 0 && uploadableFiles.every(f => f.status === 'success'), [uploadableFiles]);
    const hasFailedFiles = useMemo(() => uploadableFiles.some(f => f.status === 'error'), [uploadableFiles]);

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
            console.error("Web Audio API warning:", e);
        }
    };

    const playNotificationSound = () => {
        const audioContext = audioContextRef.current;
        if (!audioContext) return;
        if (audioContext.state === 'suspended') audioContext.resume();

        try {
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);

            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(880, audioContext.currentTime); // A5
            oscillator.frequency.exponentialRampToValueAtTime(440, audioContext.currentTime + 0.5); // Drop to A4

            gainNode.gain.setValueAtTime(0.5, audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);

            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + 0.5);

            // Double beep
            setTimeout(() => {
                const osc2 = audioContext.createOscillator();
                const gain2 = audioContext.createGain();
                osc2.connect(gain2);
                gain2.connect(audioContext.destination);
                osc2.type = 'sine';
                osc2.frequency.setValueAtTime(880, audioContext.currentTime);
                gain2.gain.setValueAtTime(0.5, audioContext.currentTime);
                gain2.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
                osc2.start(audioContext.currentTime);
                osc2.stop(audioContext.currentTime + 0.5);
            }, 600);

        } catch (error) {
            console.error("Sound playback failed", error);
        }
    };

    useEffect(() => {
        const scheduleNotifications = () => {
            try {
                const pickupDate = new Date(pickupTime);
                const now = new Date();

                // Check if the date is valid
                if (isNaN(pickupDate.getTime()) || pickupDate <= now) {
                    return;
                }

                toast.success('Reminder set. A phone alarm is a good backup.', { duration: 2000 });

                if ('Notification' in window && Notification.permission === 'granted') {
                    new Notification('Print Job Reminder', {
                        body: "It's a good idea to set an alarm on your device for your pickup time.",
                        tag: 'set-alarm-reminder',
                        silent: false,
                        vibrate: [200, 100, 200],
                        requireInteraction: true
                    } as any);

                    const timeToPickup = pickupDate.getTime() - now.getTime();

                    const existingTimeoutId = (window as any).pickupNotificationTimeout;
                    if (existingTimeoutId) {
                        clearTimeout(existingTimeoutId);
                    }

                    (window as any).pickupNotificationTimeout = setTimeout(() => {
                        playNotificationSound();
                        const notification = new Notification('Your print is ready for pickup', {
                            body: `Your print job is scheduled for pickup now from ${printer?.fullName}.`,
                            tag: 'pickup-time-notification',
                            silent: false, // We handle sound manually for better reliability
                            vibrate: [200, 100, 200],
                            requireInteraction: true,
                            icon: '/pwa-192x192.png' // Basic icon if available
                        } as any);
                        notification.onclick = () => {
                            window.focus();
                            notification.close();
                        };
                    }, timeToPickup);
                }
            } catch (error) {
                console.error('Error scheduling notification:', error);
                // Optionally, inform the user that the reminder could not be set
                toast.error('Could not set reminder. Please check the pickup time.', { duration: 2000 });
            }
        };

        if (jobType === 'Remote' && pickupTime && printer) {
            if ('Notification' in window) {
                if (Notification.permission === 'granted') {
                    scheduleNotifications();
                } else if (Notification.permission !== 'denied') {
                    Notification.requestPermission().then(permission => {
                        if (permission === 'granted') {
                            scheduleNotifications();
                        }
                    });
                }
            }
        }

        return () => {
            const existingTimeoutId = (window as any).pickupNotificationTimeout;
            if (existingTimeoutId) {
                clearTimeout(existingTimeoutId);
            }
        };
    }, [pickupTime, jobType, printer]);

    useEffect(() => {
        const fetchPrinterData = async (id: string) => {
            setLoading(true);
            try {
                // The anonymous session must exist before receipts/jobs can be read or created.
                await ensureCustomerSession().catch((e) => console.error('Could not start a customer session', e));
                const data = await getPublicPrinter(id);
                if (data) {
                    setPrinter(data);
                    addScannedPrinter(data);
                } else {
                    setError('Printer profile not found.');
                }
            } catch (err) {
                setError('Failed to load printer profile.');
            } finally {
                setLoading(false);
            }
        };

        // Payment details always come from the server. Values carried in old QR links
        // (?fullName=&bankName=&accountNumber=) are ignored: anyone could edit them.
        if (printerId) {
            fetchPrinterData(printerId);
        } else {
            setError("No printer profile specified.");
            setLoading(false);
        }
    }, [printerId, location.search]);

    // Restore session and check for pending remote jobs
    useEffect(() => {
        if (!printerId) return;
        const sessionKey = `printa_session_${printerId}`;
        const storedSession = localStorage.getItem(sessionKey);

        if (storedSession) {
            try {
                const { name, jobIds } = JSON.parse(storedSession);
                if (name) setCustomerName(name);

                if (jobIds && Array.isArray(jobIds) && jobIds.length > 0) {
                    const checkJobs = async () => {
                        try {
                            const params = [
                                Query.equal('$id', jobIds),
                                Query.equal('status', 'pending'),
                                Query.equal('jobType', 'Remote')
                            ];

                            const result = await databases.listDocuments(
                                APPWRITE_DATABASE_ID,
                                JOBS_COLLECTION_ID,
                                params
                            );

                            if (result.documents.length > 0) {
                                // We have pending remote jobs, restore the view
                                setCreatedJobIds(result.documents.map(doc => doc.$id));
                                setJobType('Remote'); // Force remote to show verification step
                                toast.success("Restored your active session.", { icon: '🔄' });
                            }
                        } catch (e) {
                            console.error("Failed to restore session", e);
                        }
                    };
                    checkJobs();
                }
            } catch (e) {
                console.error("Error parsing session", e);
            }
        }
    }, [printerId]);

    // Save session on new job creation
    useEffect(() => {
        if (printerId && createdJobIds.length > 0 && customerName && jobType === 'Remote') {
            const sessionKey = `printa_session_${printerId}`;
            const sessionData = {
                name: customerName,
                jobIds: createdJobIds,
                timestamp: new Date().getTime()
            };
            localStorage.setItem(sessionKey, JSON.stringify(sessionData));
        }
    }, [createdJobIds, customerName, printerId, jobType]);

    useEffect(() => {
        if (!printer) return;
        const customerId = getCustomerId();

        const unsubscribe = client.subscribe(getReceiptsCollectionId(), response => {
            const payload = response.payload as any;
            if (payload.printerId === printer.uid && payload.customerId === customerId) {
                if (payload.status === 'requested') {
                    toast((t) => (
                        <div onClick={() => {
                            toast.dismiss(t.id);
                            navigate(`/payment/${payload.$id}`, { state: { receiptId: payload.$id, printerName: printer.fullName, amount: payload.amount, accountNumber: printer.accountNumber, printerId: printer.uid } });
                        }}>
                            <p className="font-semibold">Payment Request from {printer.fullName}</p>
                            <p>Amount: {payload.amount} NGN. Click to upload receipt.</p>
                        </div>
                    ), {
                        duration: Infinity, // Sticky notification
                    });

                    const showNotification = () => {
                        new Notification('Payment Request', {
                            body: `A payment of ${payload.amount} NGN has been requested by ${printer.fullName}. Click to upload your receipt.`,
                            tag: `payment-request-${payload.$id}`,
                            silent: false,
                            vibrate: [200, 100, 200]
                        } as any);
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
                } else if (payload.status === 'confirmed') {
                    toast.success(`Payment confirmed by ${printer.fullName}!`, {
                        duration: 2000,
                    });
                    if (Notification.permission === 'granted') {
                        new Notification('Payment Confirmed', {
                            body: `Your payment has been confirmed by ${printer.fullName}. Your job will be attended to shortly.`,
                            silent: false,
                            vibrate: [200, 100, 200]
                        } as any);
                    }
                }
            }
        });

        return () => {
            unsubscribe();
        };
    }, [printer, navigate]);

    const handleFileCopy = () => {
        if (!printer) return;
        navigator.clipboard.writeText(printer.accountNumber).catch(() => {});
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1600);
    };

    const handleBankRedirect = () => {
        if (!printer) return;
        navigator.clipboard.writeText(printer.accountNumber).catch(err => console.error('Failed to copy:', err));
        toast.success('Account number copied to clipboard.', { duration: 2000 });

        const bankDetails = findBank(printer.bankName);
        if (!bankDetails) {
            setBankRedirectInfo(`Auto-open not supported for ${printer.bankName}, but account number is copied.`);
            return;
        }
        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
        if (isIOS) {
            if (bankDetails.iosLink) {
                setBankRedirectInfo(`Account number copied. Continue to App Store to open ${bankDetails.name}.`);
                window.location.href = bankDetails.iosLink;
            } else {
                setBankRedirectInfo(`Account number copied. Please open your banking app manually.`);
            }
            return;
        }
        if (bankDetails.deepLink) {
            setBankRedirectInfo(`Account number copied. Opening ${bankDetails.name}…`);
            let fallbackTimeout: number;
            const cleanup = () => {
                clearTimeout(fallbackTimeout);
                document.removeEventListener('visibilitychange', handleVisibilityChange);
            };
            const handleVisibilityChange = () => {
                if (document.visibilityState === 'hidden') {
                    cleanup();
                    setTimeout(() => { setBankRedirectInfo(null); }, 1500);
                }
            };
            const executeFallback = () => {
                cleanup();
                setBankRedirectInfo(`Couldn't open the app. Use copied account number.`);
                setTimeout(() => { setBankRedirectInfo(null); }, 5000);
            };
            document.addEventListener('visibilitychange', handleVisibilityChange);
            fallbackTimeout = window.setTimeout(executeFallback, 2500);
            window.location.href = bankDetails.deepLink;
        } else {
            setBankRedirectInfo(`Account number copied. Please open your banking app manually.`);
        }
    };


    const overallProgress = useMemo(() => {
        if (totalBytes === 0) return 0;
        return Math.round((uploadedBytes / totalBytes) * 100);
    }, [uploadedBytes, totalBytes]);

    const addFiles = (list: FileList | File[] | null) => {
        if (list && list.length) {
            const files = Array.from(list);
            const rejected = files.map((f: File) => checkFileBeforeUpload(f)).filter(Boolean) as string[];
            rejected.forEach((msg) => toast.error(msg, { duration: 4000 }));
            const newFiles = files.filter((f: File) => !checkFileBeforeUpload(f)).map((file: File) => ({
                id: `${file.name}-${file.lastModified}-${file.size}`,
                file,
                status: 'pending' as const,
                progress: 0,
            }));
            setUploadableFiles(newFiles);
            setTotalBytes(newFiles.reduce((acc, f) => acc + f.file.size, 0));
            setUploadedBytes(0);

            if (newFiles.length > 0) {
                setSelectedFile(newFiles[0]);
                setIsPreviewModalOpen(true);
            }
        }
        setError(null);
        setIsConfigError(false);
    };

    const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
        addFiles(e.target.files);
        e.target.value = '';
    };

    const handleBatchUpload = async (): Promise<boolean> => {
        if (!customerName || uploadableFiles.length === 0) {
            setError('Add your name and at least one file.');
            return false;
        }
        if (!acceptedTerms) {
            setError('Accept the Terms and Privacy Policy before sending.');
            return false;
        }
        setError(null);
        setIsConfigError(false);
        setIsUploading(true);

        let currentUploadedBytes = 0;
        let allSent = true;

        for (const fileToUpload of uploadableFiles) {
            // Retrying after a failure must not send files that already went through.
            if (fileToUpload.status === 'success') {
                currentUploadedBytes += fileToUpload.file.size;
                continue;
            }
            setUploadableFiles(prev => prev.map(f =>
                f.id === fileToUpload.id ? { ...f, status: 'uploading', errorMessage: undefined } : f
            ));

            try {
                const fileResponse = await uploadFileToStorage(
                    fileToUpload.file,
                    (progress) => {
                        const fileUploadedBytes = (progress.chunksUploaded / progress.chunksTotal) * fileToUpload.file.size;
                        setUploadedBytes(currentUploadedBytes + fileUploadedBytes);
                    }
                );

                const job = await createJobDocument(
                    printerId as string,
                    customerName,
                    fileToUpload.file,
                    fileResponse,
                    {
                        jobType,
                        jobDescription: jobType === 'Remote' ? jobDescription : undefined,
                        pickupTime: jobType === 'Remote' ? pickupTime : undefined,
                        customerContact: jobType === 'Remote' ? customerContact : undefined,
                    },
                    acceptedTerms,
                );

                const newJobId = job.$id;
                setCreatedJobIds(prev => [...prev, newJobId]);

                currentUploadedBytes += fileToUpload.file.size;
                setUploadedBytes(currentUploadedBytes);

                setUploadableFiles(prev => prev.map(f =>
                    f.id === fileToUpload.id ? { ...f, status: 'success' } : f
                ));

                if (printer) {
                    addFileToHistory(fileToUpload.file, printer.fullName);
                }

            } catch (err: any) {
                const message = err instanceof ApiError ? err.message : (err?.code === 400 ? 'This file type or size is not allowed.' : (err.message || 'An unexpected error occurred.'));
                setUploadableFiles(prev => prev.map(f =>
                    f.id === fileToUpload.id ? { ...f, status: 'error', errorMessage: message } : f
                ));

                if (message.toLowerCase().includes('permission') || message.toLowerCase().includes('hostname')) {
                    setIsConfigError(true);
                }
                allSent = false;
                break;
            }
        }

        setIsUploading(false);
        return allSent;
    };

    const FilePreviewModal: React.FC<{
        isOpen: boolean;
        onClose: () => void;
        onConfirm: () => void;
        file: UploadableFile | null;
    }> = ({ isOpen, onClose, onConfirm, file }) => {
        const fileUrl = useMemo(() => (isOpen && file?.file.type.startsWith('image/') ? URL.createObjectURL(file.file) : null), [isOpen, file]);
        useEffect(() => () => { if (fileUrl) URL.revokeObjectURL(fileUrl); }, [fileUrl]);
        if (!isOpen || !file) return null;
        const others = uploadableFiles.length - 1;

        return (
            <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true" aria-labelledby="preview-title">
                <div className="card w-full max-w-md p-6 shadow-xl animate-enter">
                    <h3 id="preview-title" className="text-lg font-semibold text-slate-900 dark:text-white">Send {uploadableFiles.length === 1 ? 'this file' : `these ${uploadableFiles.length} files`}?</h3>
                    <div className="mt-4">
                        {fileUrl ? (
                            <img src={fileUrl} alt={`Preview of ${file.file.name}`} className="max-h-60 w-full object-contain rounded-lg bg-slate-50 dark:bg-slate-900" />
                        ) : (
                            <div className="flex items-center gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-900">
                                <FileTextIcon className="w-8 h-8 shrink-0 text-slate-400" />
                                <div className="min-w-0">
                                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{file.file.name}</p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 num">{formatBytes(file.file.size)}</p>
                                </div>
                            </div>
                        )}
                        {others > 0 && <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">and {others} more</p>}
                    </div>
                    <div className="mt-6 flex justify-end gap-2">
                        <button onClick={onClose} className="btn btn-secondary">Choose again</button>
                        <button onClick={onConfirm} className="btn btn-primary">Confirm Selection</button>
                    </div>
                </div>
            </div>
        );
    };

    // Each chosen file shows as a small sheet of paper with its name, size and upload state.
    const FileStatusItem: React.FC<{ item: UploadableFile; index: number }> = ({ item, index }) => (
        <li className="flex items-center gap-3 h-14 px-3 rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900 animate-sheet-in" style={{ animationDelay: `${index * 40}ms` }}>
            <span className="relative grid place-items-center w-8 h-10 shrink-0 rounded-[4px] border border-slate-200 bg-slate-50 dark:border-slate-600 dark:bg-slate-800" aria-hidden="true">
                <span className="absolute top-0 right-0 w-2.5 h-2.5 rounded-bl-[3px] border-b border-l border-slate-200 bg-white dark:border-slate-600 dark:bg-slate-700" />
                <span className="mt-1 text-[8px] font-mono font-medium text-slate-500 dark:text-slate-400">{(item.file.name.split('.').pop() || '').slice(0, 4).toUpperCase()}</span>
            </span>
            <div className="flex-grow min-w-0">
                <p className="text-sm font-medium text-slate-900 dark:text-white truncate" title={item.file.name}>{item.file.name}</p>
                {item.status === 'error'
                    ? <p className="text-xs text-red-600 dark:text-red-400 truncate" title={item.errorMessage}>{item.errorMessage}</p>
                    : <p className="text-xs text-slate-500 dark:text-slate-400 num">{formatBytes(item.file.size)}</p>}
            </div>
            <span className="shrink-0 w-5 h-5 grid place-items-center" aria-label={item.status}>
                {item.status === 'uploading' && <SpinnerIcon className="w-4 h-4 text-blue-600" />}
                {item.status === 'success' && <CheckIcon className="w-4 h-4 text-green-600" />}
                {item.status === 'error' && <AlertTriangleIcon className="w-4 h-4 text-red-600" />}
            </span>
        </li>
    );

    const ConfigurationError = () => (
        <div role="alert" className="text-sm text-amber-800 bg-amber-50 p-4 rounded-lg border border-amber-200 dark:bg-amber-900/20 dark:border-amber-800 dark:text-amber-200">
            <h4 className="font-medium">Upload blocked</h4>
            <p className="mt-1">The upload was refused by the server. Try again in a moment, or ask the printer to send you a fresh link.</p>
        </div>
    );

    const centered = (content: React.ReactNode) => (
        <div className="min-h-screen flex items-center justify-center p-4">{content}</div>
    );

    if (loading) return centered(<p className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400"><SpinnerIcon className="w-4 h-4" /> Loading printer</p>);
    if (error && !printer) return centered(<p role="alert" className="max-w-sm text-sm text-red-700 bg-red-50 dark:bg-red-900/20 dark:text-red-300 p-4 rounded-lg">{error}</p>);
    if (!printer) return centered(<p className="text-sm text-slate-500 dark:text-slate-400">Loading</p>);

    if (printer.status === 'suspended') {
        return centered(
            <div className="card max-w-md w-full p-8 text-center">
                <div className="mx-auto w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-700 grid place-items-center mb-4">
                    <AlertTriangleIcon className="w-6 h-6 text-slate-500 dark:text-slate-400" />
                </div>
                <h1 className="text-xl font-semibold text-slate-900 dark:text-white">{printer.fullName} is not taking jobs</h1>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">This printer can't accept new files right now. Try again later, or use another printer's code.</p>
                <Link to="/code" className="btn btn-primary mt-6">Enter another code</Link>
            </div>
        );
    }

    const dark = theme === 'dark';
    const canSend = !!customerName.trim() && uploadableFiles.length > 0 && acceptedTerms;
    const showSent = sent || (jobType === 'Remote' && createdJobIds.length > 0 && hasFailedFiles && !isUploading);
    const recentlyChanged = printer.bankDetailsUpdatedAt && Date.now() - new Date(printer.bankDetailsUpdatedAt).getTime() < 72 * 60 * 60 * 1000;
    const resetForMore = () => { setUploadableFiles([]); setTotalBytes(0); setUploadedBytes(0); setCreatedJobIds([]); setSent(false); };

    return (
        <div className="min-h-screen flex flex-col" onClick={handlePageInteraction}>
            <header className="flex items-center justify-between h-16 px-4 sm:px-8 no-print">
                <button onClick={() => navigate('/code')} className="btn btn-ghost btn-sm -ml-2" aria-label="Back to code entry">
                    <ArrowLeftIcon className="w-[18px] h-[18px]" /> Code
                </button>
                <ThemeToggleButton />
            </header>

            <main className="flex-grow w-full max-w-5xl mx-auto px-4 sm:px-8 pb-8">
                {!soundReady && jobType === 'Remote' && (
                    <button onClick={(e) => { e.stopPropagation(); handlePageInteraction(); }} className="mb-4 w-full flex items-center gap-2 h-10 px-3 rounded-lg bg-blue-50 text-blue-800 text-sm dark:bg-blue-900/30 dark:text-blue-200">
                        <VolumeUpIcon className="w-[18px] h-[18px]" /> Tap to allow the pickup reminder sound
                    </button>
                )}

                <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start animate-enter">
                    {/* Who you are paying */}
                    <section aria-labelledby="printer-name" className="lg:sticky lg:top-6 space-y-4">
                        <div>
                            <h1 id="printer-name" className="text-[28px] sm:text-[32px] leading-tight font-semibold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                                {printer.fullName}
                                {printer.status === 'verified' && (
                                    <span title="Verified by PRINTA" className="inline-flex"><CheckCircleIcon className="w-6 h-6 text-blue-600" /><span className="sr-only">Verified</span></span>
                                )}
                            </h1>
                            <p className="mt-1 text-slate-600 dark:text-slate-400">Send your files, then pay by transfer.</p>
                        </div>

                        <div className="card p-5">
                            <p className="text-sm text-slate-500 dark:text-slate-400">Pay by transfer · {printer.bankName}</p>
                            <div className="mt-2 flex items-center gap-2">
                                <p className="text-2xl font-mono font-medium tracking-wider text-slate-900 dark:text-white num">{printer.accountNumber}</p>
                                <button onClick={handleFileCopy} className="btn btn-ghost btn-icon" aria-label={copied ? 'Copied' : 'Copy account number'}>
                                    {copied ? <CheckIcon className="w-[18px] h-[18px] text-green-600" /> : <CopyIcon className="w-[18px] h-[18px]" />}
                                </button>
                                <span aria-live="polite" className={`text-xs text-green-700 dark:text-green-400 transition-opacity ${copied ? 'opacity-100' : 'opacity-0'}`}>Copied</span>
                            </div>
                            {printer.accountName && <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{printer.accountName}</p>}

                            <p className="mt-4 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                                Only pay the account shown here{printer.accountName ? ', and check your bank shows the same account name before you confirm' : ''}.
                            </p>
                            {recentlyChanged && (
                                <p role="alert" className="mt-3 text-xs leading-relaxed text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
                                    These payment details changed in the last 3 days. If you have paid this printer before, confirm the new account with them first.
                                </p>
                            )}
                            <button onClick={handleBankRedirect} className="btn btn-secondary w-full mt-4">
                                Open {printer.bankName} <ExternalLinkIcon className="w-4 h-4" />
                            </button>
                            {bankRedirectInfo && <p className="hint text-center">{bankRedirectInfo}</p>}
                        </div>
                    </section>

                    {/* What you are sending */}
                    <section aria-label="Send files" className="card p-5 sm:p-6">
                        {showSent ? (
                            <div>
                                <div className="flex items-start gap-3">
                                    <span className="grid place-items-center w-10 h-10 shrink-0 rounded-full bg-green-50 dark:bg-green-900/30"><CheckIcon className="w-5 h-5 text-green-600" /></span>
                                    <div>
                                        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Files sent to the printer</h2>
                                        <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                                            {jobType === 'Remote' ? 'Make your pickup pass below so the printer can hand them to you.' : 'Tell the printer your name at the counter.'}
                                        </p>
                                    </div>
                                </div>
                                <ul className="mt-5 space-y-2">{uploadableFiles.map((item, i) => <FileStatusItem key={item.id} item={item} index={i} />)}</ul>
                                <button onClick={resetForMore} className="btn btn-secondary mt-5">Send more files</button>

                                {jobType === 'Remote' && createdJobIds.length > 0 && (
                                    <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-700">
                                        <IdentityVerificationStep jobIds={createdJobIds} customerName={customerName} onComplete={() => { }} />
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-5">
                                <div>
                                    <p className="label" id="job-type-label">How you'll collect</p>
                                    <div role="group" aria-labelledby="job-type-label" className="w-full">
                                        <RubberSegment
                                            items={[{ value: 'On-Site', label: "I'm at the shop" }, { value: 'Remote', label: 'Pick up later' }]}
                                            value={jobType}
                                            onChange={(v) => setJobType(v as 'On-Site' | 'Remote')}
                                            equalSlots
                                            size="md"
                                            radius={10}
                                            trackColor={dark ? '#0f172a' : '#f1f5f9'}
                                            thumbColor={dark ? '#334155' : '#ffffff'}
                                            textColor={dark ? '#94a3b8' : '#64748b'}
                                            activeTextColor={dark ? '#f8fafc' : '#0f172a'}
                                            disabled={isUploading}
                                            className="w-full"
                                        />
                                    </div>
                                    <p className="hint">{jobType === 'On-Site' ? 'The printer prints while you wait.' : 'You get a pickup pass to show when you collect.'}</p>
                                </div>

                                <div>
                                    <label htmlFor="customer-name" className="label">Your name</label>
                                    <input type="text" id="customer-name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="field" placeholder="Ada Okoro" autoComplete="name" disabled={isUploading} aria-required="true" />
                                </div>

                                <div>
                                    <p className="label" id="files-label">Files to print</p>
                                    <label
                                        htmlFor="file-upload"
                                        aria-labelledby="files-label"
                                        onDragOver={(e) => { e.preventDefault(); if (customerName) setDragOver(true); }}
                                        onDragLeave={() => setDragOver(false)}
                                        onDrop={(e) => { e.preventDefault(); setDragOver(false); if (customerName && !isUploading) addFiles(e.dataTransfer.files); }}
                                        className={`flex flex-col items-center justify-center gap-1 h-36 px-6 rounded-xl border border-dashed text-center transition-colors ${
                                            !customerName || isUploading
                                                ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-60 dark:border-slate-700 dark:bg-slate-900'
                                                : dragOver
                                                    ? 'cursor-copy border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                                                    : 'cursor-pointer border-slate-300 bg-slate-50 hover:border-slate-400 hover:bg-white dark:border-slate-600 dark:bg-slate-900 dark:hover:border-slate-500'
                                        }`}
                                    >
                                        <UploadCloudIcon className="w-6 h-6 text-slate-400" />
                                        <span className="mt-1 text-sm text-slate-700 dark:text-slate-200"><span className="font-medium text-blue-600 dark:text-blue-400">Choose files</span> or drop them here</span>
                                        <span className="text-xs text-slate-500 dark:text-slate-400">PDF, Word, Excel, PowerPoint or images · up to 25 MB each</span>
                                        <input id="file-upload" name="file-upload" type="file" className="sr-only" multiple onChange={handleFileChange} disabled={isUploading || !customerName} />
                                    </label>
                                    {!customerName && <p className="hint">Add your name first.</p>}
                                </div>

                                {uploadableFiles.length > 0 && (
                                    <ul className="space-y-2">{uploadableFiles.map((item, i) => <FileStatusItem key={item.id} item={item} index={i} />)}</ul>
                                )}

                                {isConfigError && <ConfigurationError />}
                                {error && !isConfigError && <p role="alert" className="text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-900/20 p-3 rounded-lg">{error}</p>}

                                {jobType === 'Remote' && (
                                    <div className="space-y-5 pt-1">
                                        <div>
                                            <label htmlFor="job-description" className="label">Instructions for the printer</label>
                                            <textarea id="job-description" value={jobDescription} onChange={(e) => setJobDescription(e.target.value)} rows={3} className="field" placeholder="Colour, double-sided, 2 copies"></textarea>
                                        </div>
                                        <div className="grid gap-5 sm:grid-cols-2">
                                            <div>
                                                <label htmlFor="pickup-time" className="label">Pickup time</label>
                                                <input type="datetime-local" id="pickup-time" value={pickupTime} onChange={(e) => setPickupTime(e.target.value)} className="field" />
                                            </div>
                                            <div>
                                                <label htmlFor="customer-contact" className="label">Your phone number</label>
                                                <input type="tel" id="customer-contact" value={customerContact} onChange={(e) => setCustomerContact(e.target.value)} className="field" placeholder="0801 234 5678" autoComplete="tel" />
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {isUploading && (
                                    <div aria-live="polite">
                                        <div className="flex justify-between mb-1.5 text-sm text-slate-600 dark:text-slate-300">
                                            <span>Uploading</span>
                                            <span className="num">{overallProgress}%</span>
                                        </div>
                                        <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                                            <div className="h-full rounded-full bg-blue-600 origin-left transition-transform duration-300" style={{ transform: `scaleX(${overallProgress / 100})` }} />
                                        </div>
                                    </div>
                                )}

                                <DrawCheckbox
                                    checked={acceptedTerms}
                                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                                    disabled={isUploading}
                                    label={<span className="text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
                                        I agree to the <Link to="/terms" target="_blank" className="underline underline-offset-2 text-slate-900 dark:text-white">Terms</Link> and understand the <Link to="/privacy" target="_blank" className="underline underline-offset-2 text-slate-900 dark:text-white">Privacy Policy</Link>. Only this printer can open my files, and they are deleted {RETENTION.JOB_HOURS} hours after upload.
                                    </span>}
                                />

                                <div className="flex items-center justify-between gap-3 pt-1">
                                    {jobType === 'Remote' ? (
                                        <a href={`tel:${printer.phoneNumber}`} className="btn btn-secondary" aria-label="Call the printer">
                                            <PhoneIcon className="w-[18px] h-[18px]" /> Call
                                        </a>
                                    ) : <span />}
                                    <FoldSend
                                        label="Send to Printer"
                                        pendingLabel="Sending"
                                        successLabel="Sent"
                                        retryLabel="Try again"
                                        onSend={async () => { const ok = await handleBatchUpload(); if (!ok) throw new Error('Upload failed'); }}
                                        onSuccess={() => window.setTimeout(() => setSent(true), 400)}
                                        disabled={!canSend && !isUploading}
                                        background="#2563eb"
                                        color="#ffffff"
                                        successColor="#16a34a"
                                        errorColor="#dc2626"
                                        width={220}
                                        height={48}
                                        radius={12}
                                    />
                                </div>
                            </div>
                        )}
                    </section>
                </div>
            </main>

            <PillNav printerId={printerId} />
            <Footer />

            <FilePreviewModal
                isOpen={isPreviewModalOpen}
                onClose={() => {
                    setIsPreviewModalOpen(false);
                    setUploadableFiles([]);
                }}
                onConfirm={() => setIsPreviewModalOpen(false)}
                file={selectedFile}
            />
        </div>
    );
};

export default CustomerPage;
