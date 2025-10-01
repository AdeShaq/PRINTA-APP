import React, { useState, useEffect, useMemo, useRef } from 'react';
import toast from 'react-hot-toast';
import Header from './Header';
import Footer from './Footer';
import { useAuth } from '../hooks/useAuth';
import { 
    client, getPrinter, listJobs, deleteJob, 
    deleteMultipleJobs, updateJobStatus, updateMultipleJobsStatuses, 
    getJobsCollectionId, updateUserTourStatus, updatePrinter
} from '../services/appwrite';
import type { PrintJob, Printer } from '../types';
import { DownloadIcon, PrintIcon, TrashIcon, QrCodeIcon, SearchIcon, EditIcon, AlertTriangleIcon, ExternalLinkIcon, CheckIcon, ShareIcon } from './icons';
import QRCodeModal from './QRCodeModal';
import ProfileModal from './ProfileModal';
import Tour from './Tour';

const DashboardPage: React.FC = () => {
    const { user } = useAuth();
    const [jobs, setJobs] = useState<PrintJob[]>([]);
    const [printer, setPrinter] = useState<Printer | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isQrModalOpen, setIsQrModalOpen] = useState(false);
    const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [sortBy, setSortBy] = useState('date-desc');
    const [selectedJobs, setSelectedJobs] = useState<string[]>([]);
    const [retryCount, setRetryCount] = useState(0);
    const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('pending');
    const [isTourOpen, setIsTourOpen] = useState(false);

    // Refs for tour
    const welcomeRef = useRef(null);
    const qrCodeButtonRef = useRef(null);
    const editProfileButtonRef = useRef(null);
    const statusFilterRef = useRef(null);
    const searchBarRef = useRef(null);
    const sortDropdownRef = useRef(null);
    const jobCardRef = useRef(null);
    const jobCardActionsRef = useRef(null);
    const selectAllRef = useRef(null);
    const bulkActionsRef = useRef(null);

    const handleRetry = () => {
        setRetryCount(c => c + 1);
        setError(null);
        setLoading(true);
    };

    useEffect(() => {
        if (!user) return;
        
        let unsubscribe: (() => void) | undefined;

        const setup = async () => {
            setLoading(true);
            try {
                // The user object from useAuth is now the full printer profile.
                // We can set it directly and check the tour status.
                setPrinter(user);
                if (user.hasSeenTour === false) {
                    setIsTourOpen(true);
                }

                if (user) {
                    const initialJobs = await listJobs(user.uid);
                    setJobs(initialJobs);

                    // Subscribe to real-time events
                    unsubscribe = client.subscribe(getJobsCollectionId(), response => {
                        const payload = response.payload as any;
                        const eventDoc = {
                            id: payload.$id,
                            createdAt: payload.$createdAt,
                            ...payload
                        } as PrintJob;
                        
                        // Check if the job belongs to the current printer
                        if (eventDoc.printerId !== user.uid) {
                            return;
                        }

                        if (response.events.some(e => e.includes('.create'))) {
                            setJobs(currentJobs => [eventDoc, ...currentJobs]);
                            // Play sound and show notification for new jobs
                            playNotificationSound();
                            toast.success(`New job from ${eventDoc.customerName}: "${eventDoc.fileName}"`);
                        }
                        if (response.events.some(e => e.includes('.update'))) {
                            setJobs(currentJobs => 
                                currentJobs.map(job => 
                                    job.id === eventDoc.id ? eventDoc : job
                                )
                            );
                        }
                        if (response.events.some(e => e.includes('.delete'))) {
                           setJobs(currentJobs => currentJobs.filter(job => job.id !== eventDoc.id));
                        }
                    });

                } else {
                    setError("Could not find your printer profile.");
                }
            } catch (err: any) {
                setError(err.message || 'An unknown error occurred.');
            } finally {
                setLoading(false);
            }
        };

        setup();
        
        return () => {
            if (unsubscribe) {
                unsubscribe();
            }
        };
    }, [user, retryCount]);
    
    const jobCounts = useMemo(() => {
        return {
            all: jobs.length,
            pending: jobs.filter(j => j.status === 'pending').length,
            completed: jobs.filter(j => j.status === 'completed').length,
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
                    case 'date-asc':
                        return dateA - dateB;
                    case 'name-asc':
                        return a.fileName.localeCompare(b.fileName);
                    case 'name-desc':
                        return b.fileName.localeCompare(a.fileName);
                    case 'date-desc':
                    default:
                        return dateB - dateA;
                }
            });
    }, [jobs, searchTerm, sortBy, statusFilter]);

    useEffect(() => {
        setSelectedJobs([]);
    }, [searchTerm, sortBy, statusFilter]);

    const handleSelectJob = (jobId: string) => {
        setSelectedJobs(prev => 
            prev.includes(jobId) 
                ? prev.filter(id => id !== jobId) 
                : [...prev, jobId]
        );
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
        setJobs(prevJobs => prevJobs.map(j => j.id === jobId ? {...j, status: 'completed'} : j));
        
        try {
            await updateJobStatus(jobId, 'completed');
        } catch (error) {
            console.error("Failed to mark job as complete:", error);
            setJobs(originalJobs);
            alert('Could not update job status. Please try again.');
        }
    };

    const handleBulkMarkAsComplete = async () => {
        if (selectedJobs.length === 0) return;
        
        const originalJobs = [...jobs];
        const jobsToUpdate = jobs.filter(job => selectedJobs.includes(job.id) && job.status === 'pending');
        if (jobsToUpdate.length === 0) return;
        
        const idsToUpdate = jobsToUpdate.map(j => j.id);

        setJobs(prevJobs => prevJobs.map(job => 
            idsToUpdate.includes(job.id) ? { ...job, status: 'completed' } : job
        ));
        setSelectedJobs([]);

        try {
          await updateMultipleJobsStatuses(idsToUpdate, 'completed');
        } catch (error) {
          console.error("Failed to bulk mark as complete:", error);
          setJobs(originalJobs);
          alert('Could not update job statuses. Please try again.');
        }
    };

    const handleBulkDelete = async () => {
        if (selectedJobs.length === 0) return;
        const count = selectedJobs.length;
        if (window.confirm(`Are you sure you want to delete ${count} selected job(s)? This action cannot be undone.`)) {
            const originalJobs = [...jobs];
            const jobsToDelete = jobs.filter(job => selectedJobs.includes(job.id));
            
            setJobs(prevJobs => prevJobs.filter(job => !selectedJobs.includes(job.id)));
            setSelectedJobs([]);

            try {
              await deleteMultipleJobs(jobsToDelete);
            } catch (error) {
              console.error("Failed to delete jobs:", error);
              setJobs(originalJobs);
              alert('Could not delete jobs. Please try again.');
            }
        }
    };

    const handleDelete = async (job: PrintJob) => {
        if (window.confirm('Are you sure you want to delete this print job? This action cannot be undone.')) {
            const originalJobs = [...jobs];
            setJobs(prevJobs => prevJobs.filter(j => j.id !== job.id));
            setSelectedJobs(prev => prev.filter(id => id !== job.id));
            try {
              await deleteJob(job);
            } catch (error) {
              console.error("Failed to delete job:", error);
              setJobs(originalJobs);
              alert('Could not delete job. Please try again.');
            }
        }
    };
    
    const handleDownload = (fileUrl: string, fileName: string) => {
        const link = document.createElement('a');
        link.href = fileUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
    
    const handlePrintFile = (fileUrl: string, fileName: string) => {
        const iframe = document.createElement('iframe');
        iframe.style.display = 'none';
        document.body.appendChild(iframe);

        const isImage = /\.(jpg|jpeg|png|gif)$/i.test(fileName);

        iframe.onload = () => {
            setTimeout(() => { // A small timeout can help ensure the content is fully rendered before printing
                iframe.contentWindow?.focus();
                iframe.contentWindow?.print();
                document.body.removeChild(iframe);
            }, 100);
        };

        if (isImage) {
            const doc = iframe.contentWindow?.document;
            if (doc) {
                doc.open();
                doc.write(`
                    <html>
                        <head>
                            <title>Print ${fileName}</title>
                            <style>
                                @media print {
                                    @page { size: auto; margin: 0; }
                                    body { margin: 0; }
                                    img { max-width: 100%; max-height: 100vh; display: block; margin: auto; }
                                }
                            </style>
                        </head>
                        <body style="display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0;">
                            <img src="${fileUrl}" />
                        </body>
                    </html>
                `);
                doc.close();
            }
        } else {
            iframe.src = fileUrl;
        }
    }
    
    const handleShare = async (job: PrintJob) => {
        if (navigator.share) {
            try {
                const response = await fetch(job.fileUrl);
                const blob = await response.blob();
                const file = new File([blob], job.fileName, { type: blob.type });

                await navigator.share({
                    files: [file],
                    title: `Print Job: ${job.fileName}`,
                    text: `Here is the file "${job.fileName}" from ${job.customerName}.`,
                });
            } catch (error: any) {
                // Don't show an error if the user canceled the share dialog
                if (error.name === 'AbortError') {
                    return;
                }
                console.error('Error sharing:', error);
                toast.error('Could not share the file.');
            }
        } else {
            toast.error('Web Share API is not supported in your browser.');
        }
    };

    const playNotificationSound = () => {
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        if (!audioContext) return;

        try {
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);

            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(880, audioContext.currentTime); // A5 note
            gainNode.gain.setValueAtTime(0.5, audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.1);

            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + 0.1);
        } catch (error) {
            console.error("Could not play notification sound:", error);
        }
    };

    const getTimeRemaining = (expiryDate: string): string => {
        const expiry = new Date(expiryDate).getTime();
        const now = new Date().getTime();
        const diff = expiry - now;

        if (diff <= 0) return "Expired";
        
        const hours = Math.floor(diff / (1000 * 60 * 60));
        if (hours > 0) return `Expires in ~${hours}h`;

        const minutes = Math.floor(diff / (1000 * 60));
        if (minutes > 0) return `Expires in ${minutes}m`;

        return "Expires soon";
    };

    const handleOpenQrModal = async () => {
        if (!printer) return;

        // Lazy backfill for existing users without a printerCode
        if (!printer.printerCode) {
            const toastId = toast.loading('Generating your unique printer code...');
            try {
                const newCode = `PRNTA-${printer.uid.slice(-6).toUpperCase()}`;
                await updatePrinter(printer.uid, { printerCode: newCode });

                // Update local state to reflect the change immediately
                const updatedPrinter = { ...printer, printerCode: newCode };
                setPrinter(updatedPrinter);

                toast.success('Your new code has been generated!', { id: toastId });
                setIsQrModalOpen(true);
            } catch (error) {
                console.error("Failed to generate and save printer code:", error);
                toast.error('Could not generate your code. Please try again.', { id: toastId });
            }
        } else {
            setIsQrModalOpen(true);
        }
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
                    </div>
                    <div ref={isFirst ? jobCardActionsRef : null} className="flex items-center space-x-1 sm:space-x-2 justify-end">
                        {job.status === 'pending' && (
                             <button onClick={() => handleMarkAsComplete(job.id)} className="p-2 text-green-600 dark:text-green-500 hover:bg-green-100 dark:hover:bg-green-900/40 hover:text-green-700 dark:hover:text-green-400 rounded-full transition-colors" aria-label={`Mark ${job.fileName} as complete`}>
                                <CheckIcon className="w-5 h-5" />
                            </button>
                        )}
                        <button onClick={() => handleDownload(job.fileUrl, job.fileName)} className="p-2 text-gray-600 dark:text-gray-400 hover:bg-blue-100 dark:hover:bg-slate-700 hover:text-blue-700 dark:hover:text-blue-300 rounded-full transition-colors" aria-label={`Download ${job.fileName}`}><DownloadIcon className="w-5 h-5" /></button>
                        <button onClick={() => handlePrintFile(job.fileUrl, job.fileName)} className="p-2 text-gray-600 dark:text-gray-400 hover:bg-blue-100 dark:hover:bg-slate-700 hover:text-blue-700 dark:hover:text-blue-300 rounded-full transition-colors" aria-label={`Print ${job.fileName}`}><PrintIcon className="w-5 h-5" /></button>
                        <button onClick={() => handleShare(job)} className="p-2 text-gray-600 dark:text-gray-400 hover:bg-blue-100 dark:hover:bg-slate-700 hover:text-blue-700 dark:hover:text-blue-300 rounded-full transition-colors" aria-label={`Share ${job.fileName}`}><ShareIcon className="w-5 h-5" /></button>
                        <button onClick={() => handleDelete(job)} className="p-2 text-red-500 hover:bg-red-100 dark:hover:bg-red-900/40 rounded-full transition-colors" aria-label={`Delete ${job.fileName}`}><TrashIcon className="w-5 h-5" /></button>
                    </div>
                </div>
            </div>
        )
    }

    const StatusFilter: React.FC<{
        currentFilter: 'all' | 'pending' | 'completed';
        setFilter: (filter: 'all' | 'pending' | 'completed') => void;
        counts: { pending: number; completed: number; all: number };
    }> = ({ currentFilter, setFilter, counts }) => {
        const filters: Array<{ id: 'all' | 'pending' | 'completed'; label: string }> = [
            { id: 'pending', label: 'Pending' },
            { id: 'completed', label: 'Completed' },
            { id: 'all', label: 'All Jobs' },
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
        if (loading) {
            return <p className="text-center text-gray-500 dark:text-gray-400">Loading jobs...</p>;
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
                        {filteredAndSortedJobs.map((job, index) =>
                            <JobCard 
                                key={job.id} 
                                job={job} 
                                isSelected={selectedJobs.includes(job.id)} 
                                onSelect={handleSelectJob}
                                isFirst={index === 0}
                            />
                        )}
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
        {
            target: welcomeRef,
            content: "Welcome to your Printa dashboard! This quick tour will show you the main features.",
        },
        {
            target: qrCodeButtonRef,
            content: "This is your personal QR code. Customers can scan this to send files directly to you.",
            placement: 'left',
        },
        {
            target: editProfileButtonRef,
            content: "You can edit your business name, and other details here.",
            placement: 'left',
        },
        {
            target: statusFilterRef,
            content: "Filter your jobs by status: Pending, Completed, or All.",
            placement: 'bottom',
        },
        {
            target: searchBarRef,
            content: "Quickly find a specific job by searching for the customer's name or the file name.",
            placement: 'bottom',
        },
        {
            target: sortDropdownRef,
            content: "Sort your jobs by date or file name to organize your workflow.",
            placement: 'left',
        },
        ...filteredAndSortedJobs.length > 0 ? [{
            target: jobCardRef,
            content: "New print jobs from your customers will appear here in real-time.",
            placement: 'bottom',
        }] : [],
        ...filteredAndSortedJobs.length > 0 ? [{
            target: jobCardActionsRef,
            content: "For each job, you can complete, save, download, print, share or delete it.",
            placement: 'left',
        }] : [],
        {
            target: selectAllRef,
            content: "You can select multiple jobs to perform bulk actions.",
            placement: 'right',
        },
        ...selectedJobs.length > 0 ? [{
            target: bulkActionsRef,
            content: "Perform actions like 'Complete' or 'Delete' on all selected jobs at once.",
            placement: 'bottom',
        }] : [],
    ].filter(Boolean);

    return (
        <div className="min-h-screen bg-slate-100 dark:bg-slate-900 flex flex-col">
            <Header />
            <main className="flex-grow max-w-4xl mx-auto py-8 px-4 sm:px-6 lg:px-8 w-full">
                <div ref={welcomeRef} className="flex flex-col sm:flex-row justify-between sm:items-center mb-6 gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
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
                            onClick={handleOpenQrModal}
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
                    // Update the user's profile in the database to mark the tour as seen.
                    if (user) {
                        updateUserTourStatus(user.uid, true).catch(err => {
                            // As a fallback, use localStorage if the DB update fails
                            console.error("Failed to update tour status in DB:", err);
                            localStorage.setItem('printa-tour-completed', 'true');
                        });
                    } else {
                        // Fallback for safety, though user should always exist here.
                        localStorage.setItem('printa-tour-completed', 'true');
                    }
                }}
                steps={tourSteps}
            />
            <Footer />
        </div>
    );
};

export default DashboardPage;