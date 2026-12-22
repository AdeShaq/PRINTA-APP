import React, { useState, useEffect, ChangeEvent, useMemo } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getPublicPrinter, uploadFileToStorage, createJobDocument, ensureCustomerSession, ApiError } from '../services/appwrite';
import { checkFileBeforeUpload, RETENTION } from '../shared/validation.js';
import { Link } from 'react-router-dom';
import { addScannedPrinter, addFileToHistory } from '../services/history';
import type { Printer } from '../types';
import { ArrowLeftIcon, CopyIcon, UploadCloudIcon, CheckCircleIcon, ExternalLinkIcon, SpinnerIcon, AlertTriangleIcon, RefreshCwIcon, UserIcon, FileTextIcon, HistoryIcon, PhoneIcon, VolumeUpIcon, XIcon } from './icons';
import { findBank } from '../services/bankInfo';
import { client, getReceiptsCollectionId, databases, APPWRITE_DATABASE_ID, JOBS_COLLECTION_ID } from '../services/appwrite';
import { Query } from 'appwrite';
import { getCustomerId } from '../services/history';
import Footer from './Footer';
import PillNav from './PillNav';
import ThemeToggleButton from './ThemeToggleButton';
import IdentityVerificationStep from './IdentityVerificationStep';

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

                toast.success('Reminder set! We recommend setting a personal alarm as well.', { duration: 2000 });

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
                        const notification = new Notification('Time to Pick Up Your Order!', {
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
                            <p className="font-bold">Payment Request from {printer.fullName}</p>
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
        navigator.clipboard.writeText(printer.accountNumber);
        toast.success('Account number copied to clipboard.', { duration: 2000 });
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
            setBankRedirectInfo(`Copied! Trying to open your ${bankDetails.name} app...`);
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

    const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            const rejected = Array.from(e.target.files).map((f: File) => checkFileBeforeUpload(f)).filter(Boolean) as string[];
            rejected.forEach((msg) => toast.error(msg, { duration: 4000 }));
            const newFiles = Array.from(e.target.files).filter((f: File) => !checkFileBeforeUpload(f)).map((file: File) => ({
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

    const handleBatchUpload = async () => {
        if (!customerName || uploadableFiles.length === 0) {
            setError('Please provide your name and select at least one file.');
            return;
        }
        if (!acceptedTerms) {
            setError('Please accept the Terms and Privacy Policy before sending.');
            return;
        }
        setError(null);
        setIsConfigError(false);
        setIsUploading(true);

        let currentUploadedBytes = 0;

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
                break;
            }
        }

        setIsUploading(false);
    };

    const FilePreviewModal: React.FC<{
        isOpen: boolean;
        onClose: () => void;
        onConfirm: () => void;
        file: UploadableFile | null;
    }> = ({ isOpen, onClose, onConfirm, file }) => {
        if (!isOpen || !file) return null;

        const isImage = file.file.type.startsWith('image/');
        const fileUrl = URL.createObjectURL(file.file);

        return (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full max-w-md p-6">
                    <h3 className="text-lg font-medium text-slate-900 dark:text-white">Confirm Upload</h3>
                    <div className="mt-4">
                        {isImage ? (
                            <img src={fileUrl} alt="File preview" className="max-h-60 w-full object-contain rounded-md" />
                        ) : (
                            <div className="p-4 bg-slate-100 dark:bg-slate-700 rounded-md text-center">
                                <FileTextIcon className="w-16 h-16 mx-auto text-slate-400" />
                                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{file.file.name}</p>
                            </div>
                        )}
                    </div>
                    <div className="mt-6 flex justify-end gap-3">
                        <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 rounded-md">
                            Cancel
                        </button>
                        <button onClick={onConfirm} className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md">
                            Confirm Selection
                        </button>
                    </div>
                </div>
            </div>
        );
    };

    const FileStatusItem: React.FC<{ item: UploadableFile }> = ({ item }) => {
        return (
            <div className="p-3 bg-slate-50 rounded-md flex items-center gap-3">
                <div className="flex-shrink-0">
                    {item.status === 'uploading' && <SpinnerIcon className="w-5 h-5 text-blue-500" />}
                    {item.status === 'success' && <CheckCircleIcon className="w-5 h-5 text-green-500" />}
                    {item.status === 'error' && <AlertTriangleIcon className="w-5 h-5 text-red-500" />}
                    {item.status === 'pending' && <div className="w-5 h-5"><UploadCloudIcon className="w-5 h-5 text-slate-400" /></div>}
                </div>
                <div className="flex-grow min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate" title={item.file.name}>{item.file.name}</p>
                    {item.status === 'error' && <p className="text-xs text-red-600 truncate" title={item.errorMessage}>{item.errorMessage}</p>}
                </div>
            </div>
        );
    };

    const ConfigurationError = () => (
        <div role="alert" className="text-sm text-amber-800 bg-amber-50 p-4 rounded-md border border-amber-200 mt-4">
            <h4 className="font-bold">Configuration Needed</h4>
            <p className="mt-1">
                An upload failed due to a configuration issue. This usually means the app's hostname hasn't been added as a Web Platform in your Appwrite project, or bucket permissions are incorrect.
            </p>
            <p className="mt-2">
                <strong>Action:</strong> Please check your <a href="https://cloud.appwrite.io" target="_blank" rel="noopener noreferrer" className="font-medium underline hover:text-amber-900">Appwrite Dashboard</a>. Ensure your hostname is added under **Platforms**, and that the **`uploads`** bucket has **Create** and **Read** permissions for the **Any** role.
            </p>
        </div>
    );

    if (loading) return <div className="min-h-screen bg-slate-100 dark:bg-slate-900 flex items-center justify-center"><p className="text-slate-500 dark:text-slate-400 animate-pulse">Loading Printer Profile...</p></div>;
    if (error && !printer) return <div className="min-h-screen bg-slate-100 dark:bg-slate-900 flex items-center justify-center"><p className="text-red-600 bg-red-100 dark:bg-red-900/20 dark:text-red-400 p-4 rounded-md">{error}</p></div>;
    if (!printer) return <div className="min-h-screen flex items-center justify-center dark:bg-slate-900 dark:text-white">Loading...</div>;

    // --- SUSPRNSION LOCK ---
    if (printer.status === 'suspended') {
        return (
            <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex flex-col items-center justify-center p-4">
                <div className="max-w-md w-full bg-white dark:bg-slate-800 rounded-xl shadow-lg p-8 text-center border border-slate-200 dark:border-slate-700">
                    <div className="mx-auto w-16 h-16 bg-slate-100 dark:bg-slate-700 rounded-full flex items-center justify-center mb-4">
                        <AlertTriangleIcon className="w-8 h-8 text-slate-500 dark:text-slate-400" />
                    </div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Service Unavailable</h1>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed mb-6">
                        We apologize, but <strong>{printer.fullName}</strong> is currently unable to accept new print jobs.
                        <br /><br />
                        Please check back later or try finding another <strong>PRINTA verified vendor.</strong>
                    </p>
                    <a href="/" className="inline-block px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-full font-medium transition-colors">
                        Find a Printer
                    </a>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-100 dark:bg-slate-900 flex flex-col" onClick={handlePageInteraction}>
            <main className="flex-grow flex items-center justify-center p-4">
                <div className="relative w-full max-w-lg mx-auto bg-white dark:bg-slate-800 rounded-xl shadow-lg flex flex-col" style={{ maxHeight: 'calc(100vh - 4rem)' }}>

                    {!soundReady && jobType === 'Remote' && (
                        <div className="absolute -top-14 left-0 right-0 bg-blue-600 text-white px-4 py-2 rounded-lg shadow-lg flex items-center justify-between z-50 animate-bounce">
                            <div className="flex items-center gap-2">
                                <VolumeUpIcon className="w-5 h-5" />
                                <span className="text-sm font-medium">Tap here to enable reminder sounds</span>
                            </div>
                            <button onClick={(e) => { e.stopPropagation(); handlePageInteraction(); }} className="p-1 hover:bg-blue-700 rounded-full">
                                <XIcon className="w-4 h-4" />
                            </button>
                        </div>
                    )}
                    <div className="absolute top-4 left-4">
                        <button onClick={() => navigate('/code')} className="p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-colors" aria-label="Go back">
                            <ArrowLeftIcon className="w-6 h-6" />
                        </button>
                    </div>
                    <div className="absolute top-4 right-4">
                        <ThemeToggleButton />
                    </div>
                    <div className="p-6 sm:p-8 shrink-0">
                        <h1 className="text-2xl sm:text-3xl font-bold text-center text-slate-800 dark:text-white pt-8 flex items-center justify-center gap-2">
                            {printer.fullName}
                            {printer.status === 'verified' && (
                                <span title="Verified Printer">
                                    <CheckCircleIcon className="w-6 h-6 text-blue-500" />
                                </span>
                            )}
                        </h1>
                        <p className="text-center text-slate-500 dark:text-slate-400 mt-1">Send your files for printing.</p>

                        <div className="mt-6 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg p-4">
                            <p className="text-sm font-medium text-slate-600 dark:text-slate-300 text-center">Payment Details</p>
                            <div className="mt-3 text-center">
                                <p className="font-semibold text-blue-900 dark:text-blue-300">{printer.bankName}</p>
                                <div className="flex justify-center items-center gap-2 mt-1">
                                    <p className="text-xl sm:text-2xl text-slate-700 dark:text-slate-200 tracking-wider font-mono">{printer.accountNumber}</p>
                                    <button onClick={handleFileCopy} className="p-1.5 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-600 rounded-md transition-colors" aria-label="Copy account number">
                                        <CopyIcon className="w-5 h-5" />
                                    </button>
                                </div>
                                {printer.accountName && <p className="text-sm text-slate-700 dark:text-slate-300 mt-1">Account name: <strong>{printer.accountName}</strong></p>}
                            </div>
                            <p className="mt-3 text-xs text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded p-2">
                                <strong>Stay safe:</strong> only pay the account shown on this page{printer.accountName ? ', and check your bank shows the account name above before you confirm' : ''}.
                            </p>
                            {printer.bankDetailsUpdatedAt && Date.now() - new Date(printer.bankDetailsUpdatedAt).getTime() < 72 * 60 * 60 * 1000 && (
                                <p role="alert" className="mt-2 text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded p-2">
                                    These payment details were changed in the last 3 days. If you have paid this printer before, confirm the new account with them before paying.
                                </p>
                            )}
                            <button onClick={handleBankRedirect} className="mt-4 w-full flex justify-center items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
                                Pay with {printer.bankName} App <ExternalLinkIcon className="w-4 h-4" />
                            </button>
                            {bankRedirectInfo && <p className="text-xs text-center text-slate-500 dark:text-slate-400 mt-2">{bankRedirectInfo}</p>}
                        </div>

                        <div className="mt-6">
                            <div className="flex justify-center rounded-lg bg-slate-100 dark:bg-slate-700 p-1">
                                <button
                                    onClick={() => setJobType('On-Site')}
                                    className={`w-full px-3 py-2 text-sm font-medium rounded-md transition-colors focus:outline-none ${jobType === 'On-Site' ? 'bg-white dark:bg-slate-800 shadow text-blue-600' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600/50'}`}
                                >
                                    On-Site
                                </button>
                                <button
                                    onClick={() => setJobType('Remote')}
                                    className={`w-full px-3 py-2 text-sm font-medium rounded-md transition-colors focus:outline-none ${jobType === 'Remote' ? 'bg-white dark:bg-slate-800 shadow text-blue-600' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600/50'}`}
                                >
                                    Remote
                                </button>
                            </div>
                        </div>
                    </div>
                    <div className="flex-grow overflow-y-auto px-6 sm:px-8 pb-8">
                        <div className="mt-8">
                            {(uploadCompleted || (jobType === 'Remote' && createdJobIds.length > 0)) ? (
                                <div className="text-center p-4 bg-green-50 dark:bg-green-900/20 text-green-800 dark:text-green-300 rounded-lg border border-green-200 dark:border-green-800/30">
                                    <CheckCircleIcon className="w-12 h-12 mx-auto text-green-500" />
                                    <h3 className="mt-2 text-lg font-semibold">Upload Successful!</h3>
                                    <p className="mt-1 text-sm">Your file(s) have been sent to the printer.</p>
                                    <button onClick={() => { setUploadableFiles([]); setTotalBytes(0); setUploadedBytes(0); setCreatedJobIds([]); }} className="mt-4 px-4 py-2 text-sm font-medium text-blue-700 bg-blue-100 dark:bg-blue-900/50 dark:text-blue-300 hover:bg-blue-200 dark:hover:bg-blue-900/80 rounded-md">
                                        Send More Files
                                    </button>

                                    {jobType === 'Remote' && createdJobIds.length > 0 && (
                                        <div className="mt-8 text-left border-t border-slate-200 dark:border-slate-700 pt-6">
                                            <IdentityVerificationStep
                                                jobIds={createdJobIds}
                                                customerName={customerName}
                                                onComplete={() => { }}
                                            />
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <div>
                                        <label htmlFor="customer-name" className="block text-sm font-medium text-gray-700 dark:text-slate-300">Your Name</label>
                                        <input type="text" id="customer-name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm text-gray-900 dark:text-slate-200 placeholder-gray-400 dark:placeholder-slate-500 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm" placeholder="e.g., Ada Okoro" disabled={isUploading} aria-required="true" />
                                    </div>

                                    <div>
                                        <label htmlFor="file-upload" className="block text-sm font-medium text-gray-700 dark:text-slate-300">File(s) to Print</label>
                                        <div className={`mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 dark:border-slate-600 border-dashed rounded-md ${!customerName ? 'opacity-50 cursor-not-allowed' : ''}`}>
                                            <div className="space-y-1 text-center">
                                                <UploadCloudIcon className="mx-auto h-12 w-12 text-gray-400 dark:text-slate-500" />
                                                <div className="flex text-sm text-gray-600 dark:text-slate-400">
                                                    <label htmlFor="file-upload" className={`relative rounded-md font-medium text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-blue-500 ${!customerName ? 'cursor-not-allowed' : 'cursor-pointer bg-white dark:bg-slate-800'}`}>
                                                        <span>Select file(s)</span>
                                                        <input id="file-upload" name="file-upload" type="file" className="sr-only" multiple onChange={handleFileChange} disabled={isUploading || !customerName} />
                                                    </label>
                                                    <p className="pl-1">or drag and drop</p>
                                                </div>
                                                <p className="text-xs text-gray-500 dark:text-slate-500">PDF, DOCX, PNG, JPG etc.</p>
                                                <p className="text-xs text-gray-500 dark:text-slate-500 mt-1">Max file size: 50MB per file.</p>
                                            </div>
                                        </div>
                                    </div>

                                    {uploadableFiles.length > 0 && (
                                        <div className="space-y-2">
                                            {uploadableFiles.map(item => <FileStatusItem key={item.id} item={item} />)}
                                        </div>
                                    )}

                                    {isConfigError && <ConfigurationError />}
                                    {error && !isConfigError && <p role="alert" className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 p-3 rounded-md">{error}</p>}

                                    {jobType === 'Remote' && (
                                        <div className="space-y-4 mt-4">
                                            <div>
                                                <label htmlFor="job-description" className="block text-sm font-medium text-gray-700 dark:text-slate-300">Task</label>
                                                <textarea id="job-description" value={jobDescription} onChange={(e) => setJobDescription(e.target.value)} rows={3} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm text-gray-900 dark:text-slate-200 placeholder-gray-400 dark:placeholder-slate-500 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm" placeholder="e.g., Print in color, double-sided"></textarea>
                                            </div>
                                            <div>
                                                <label htmlFor="pickup-time" className="block text-sm font-medium text-gray-700 dark:text-slate-300">Pickup Time</label>
                                                <input type="datetime-local" id="pickup-time" value={pickupTime} onChange={(e) => setPickupTime(e.target.value)} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm text-gray-900 dark:text-slate-200 placeholder-gray-400 dark:placeholder-slate-500 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm" />
                                            </div>
                                            <div>
                                                <label htmlFor="customer-contact" className="block text-sm font-medium text-gray-700 dark:text-slate-300">Your Contact Number</label>
                                                <input type="tel" id="customer-contact" value={customerContact} onChange={(e) => setCustomerContact(e.target.value)} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm text-gray-900 dark:text-slate-200 placeholder-gray-400 dark:placeholder-slate-500 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm" placeholder="e.g., 08012345678" />
                                            </div>
                                        </div>
                                    )}

                                    {isUploading && (
                                        <div className="my-4" aria-live="polite">
                                            <div className="flex justify-between mb-1 gap-4">
                                                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Overall Progress</span>
                                                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{overallProgress}%</span>
                                            </div>
                                            <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2.5">
                                                <div className="bg-blue-600 h-2.5 rounded-full" style={{ width: `${overallProgress}%` }}></div>
                                            </div>
                                        </div>
                                    )}

                                    <label className="mt-4 flex items-start gap-3 text-xs text-slate-600 dark:text-slate-400">
                                        <input type="checkbox" checked={acceptedTerms} onChange={(e) => setAcceptedTerms(e.target.checked)} disabled={isUploading} className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600" />
                                        <span>
                                            I agree to the <Link to="/terms" target="_blank" className="underline text-blue-600">Terms</Link> and understand the <Link to="/privacy" target="_blank" className="underline text-blue-600">Privacy Policy</Link>: only this printer can open my files, and they are deleted automatically {RETENTION.JOB_HOURS} hours after upload.
                                        </span>
                                    </label>

                                    <div className={`mt-6 flex gap-3 ${jobType === 'Remote' ? 'justify-between' : 'justify-center'}`}>
                                        <button
                                            onClick={handleBatchUpload}
                                            disabled={isUploading || !customerName || uploadableFiles.length === 0 || !acceptedTerms}
                                            className="w-full flex justify-center items-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-slate-400 disabled:cursor-not-allowed"
                                        >
                                            {isUploading ? 'Uploading...' : 'Send to Printer'}
                                        </button>
                                        {jobType === 'Remote' && (
                                            <a
                                                href={`tel:${printer.phoneNumber}`}
                                                className="flex-shrink-0 flex items-center justify-center p-3 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                                                aria-label="Call printer"
                                            >
                                                <PhoneIcon className="w-5 h-5" />
                                            </a>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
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
                onConfirm={() => {
                    setIsPreviewModalOpen(false);
                }}
                file={selectedFile}
            />
        </div>
    );
};

export default CustomerPage;