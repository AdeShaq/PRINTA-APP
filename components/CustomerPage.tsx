import React, { useState, useEffect, ChangeEvent, useMemo } from 'react';
import { useParams, useLocation } from 'react-router-dom';
import { getPrinter, uploadFileToStorage, createJobDocument } from '../services/appwrite';
import type { Printer } from '../types';
import { CopyIcon, UploadCloudIcon, CheckCircleIcon, ExternalLinkIcon, SpinnerIcon, AlertTriangleIcon, RefreshCwIcon } from './icons';
import { findBank } from '../services/bankInfo';

interface UploadableFile {
  id: string;
  file: File;
  status: 'pending' | 'uploading' | 'success' | 'error';
  errorMessage?: string;
  progress: number; // New field to track individual file progress
}

const CustomerPage: React.FC = () => {
    const { printerId } = useParams<{ printerId: string }>();
    const location = useLocation();
    const [printer, setPrinter] = useState<Printer | null>(null);
    const [customerName, setCustomerName] = useState('');
    
    const [uploadableFiles, setUploadableFiles] = useState<UploadableFile[]>([]);
    const [isUploading, setIsUploading] = useState(false);
    
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isConfigError, setIsConfigError] = useState(false);
    const [copySuccess, setCopySuccess] = useState(false);
    const [bankRedirectInfo, setBankRedirectInfo] = useState<string | null>(null);
    
    const uploadCompleted = useMemo(() => uploadableFiles.length > 0 && uploadableFiles.every(f => f.status === 'success'), [uploadableFiles]);
    const hasFailedFiles = useMemo(() => uploadableFiles.some(f => f.status === 'error'), [uploadableFiles]);

    useEffect(() => {
        const fetchPrinterData = async (id: string) => {
            setLoading(true);
            try {
                const data = await getPrinter(id);
                if (data) {
                    setPrinter(data);
                } else {
                    setError('Printer profile not found.');
                }
            } catch (err) {
                setError('Failed to load printer profile.');
            } finally {
                setLoading(false);
            }
        };

        const searchParams = new URLSearchParams(location.search);
        const fullName = searchParams.get('fullName');
        const bankName = searchParams.get('bankName');
        const accountNumber = searchParams.get('accountNumber');
        
        if (printerId && fullName && bankName && accountNumber) {
            const printerData: Printer = {
                uid: printerId, fullName, bankName, accountNumber,
                email: '', phoneNumber: '', businessAddress: '',
            };
            setPrinter(printerData);
            setLoading(false);
        } else if (printerId) {
            fetchPrinterData(printerId);
        } else {
            setError("No printer profile specified.");
            setLoading(false);
        }
    }, [printerId, location.search]);

    const handleFileCopy = () => {
        if (!printer) return;
        navigator.clipboard.writeText(printer.accountNumber);
        setCopySuccess(true);
        setTimeout(() => setCopySuccess(false), 2000);
    };
    
    const handleBankRedirect = () => {
        if (!printer) return;
        navigator.clipboard.writeText(printer.accountNumber).catch(err => console.error('Failed to copy:', err));
        setCopySuccess(true); 
        const bankDetails = findBank(printer.bankName);
        if (!bankDetails) {
            setBankRedirectInfo(`Auto-open not supported for ${printer.bankName}, but account number is copied.`);
            setTimeout(() => setCopySuccess(false), 3000);
            return;
        }
        const isIOS = ['iPad', 'iPhone', 'iPod'].some(device => navigator.userAgent.includes(device)) && !(window as any).MSStream;
        if (isIOS) {
            if (bankDetails.iosLink) {
                setBankRedirectInfo(`Account number copied. Continue to App Store to open ${bankDetails.name}.`);
                window.location.href = bankDetails.iosLink;
            } else {
                setBankRedirectInfo(`Account number copied. Please open your banking app manually.`);
                setTimeout(() => setCopySuccess(false), 3000);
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
                    setTimeout(() => { setBankRedirectInfo(null); setCopySuccess(false); }, 1500);
                }
            };
            const executeFallback = () => {
                cleanup();
                setBankRedirectInfo(`Couldn't open the app. Use copied account number.`);
                setTimeout(() => { setBankRedirectInfo(null); setCopySuccess(false); }, 5000);
            };
            document.addEventListener('visibilitychange', handleVisibilityChange);
            fallbackTimeout = window.setTimeout(executeFallback, 2500);
            window.location.href = bankDetails.deepLink;
        } else {
            setBankRedirectInfo(`Account number copied. Please open your banking app manually.`);
            setTimeout(() => setCopySuccess(false), 3000);
        }
    };


    const [totalUploadProgress, setTotalUploadProgress] = useState(0);

    const currentUploadingFile = useMemo(() => {
        return uploadableFiles.find(f => f.status === 'uploading');
    }, [uploadableFiles]);

    const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            const newFiles = Array.from(e.target.files).map(file => ({
                id: `${file.name}-${file.lastModified}-${file.size}`,
                file,
                status: 'pending' as const,
                progress: 0,
            }));
            setUploadableFiles(newFiles);
            setTotalUploadProgress(0); // Reset progress when files change
        }
        setError(null);
        setIsConfigError(false);
    };

    const uploadFile = async (
        fileToUpload: UploadableFile,
        batchTotalSize: number,
        onProgress: (bytesUploaded: number) => void
    ) => {
        if (!printerId) return;

        setUploadableFiles(prev => prev.map(f =>
            f.id === fileToUpload.id ? { ...f, status: 'uploading', errorMessage: undefined } : f
        ));

        try {
            const fileResponse = await uploadFileToStorage(
                fileToUpload.file,
                (progressData) => {
                    if (progressData) {
                        const chunkBytes = progressData.chunksUploaded * progressData.chunkSize;
                        onProgress(chunkBytes);
                    }
                }
            );

            await createJobDocument(printerId, customerName, fileToUpload.file, fileResponse);

            setUploadableFiles(prev => prev.map(f =>
                f.id === fileToUpload.id ? { ...f, status: 'success' } : f
            ));

        } catch (err: any) {
            const message = err.message || 'An unexpected error occurred.';
            setUploadableFiles(prev => prev.map(f =>
                f.id === fileToUpload.id ? { ...f, status: 'error', errorMessage: message } : f
            ));
            if (message.toLowerCase().includes('permission') || message.toLowerCase().includes('hostname')) {
                setIsConfigError(true);
            }
            // If a file fails, we consider its contribution to progress as "lost"
            // and subtract it from the total to ensure accuracy for retries.
            onProgress(-fileToUpload.file.size);
        }
    };

    const handleBatchUpload = async () => {
        if (!customerName || uploadableFiles.length === 0) {
            setError('Please provide your name and select at least one file.');
            return;
        }
        setError(null);
        setIsConfigError(false);
        setIsUploading(true);

        const filesToProcess = uploadableFiles.filter(f => f.status === 'pending' || f.status === 'error');
        const batchTotalSize = filesToProcess.reduce((acc, f) => acc + f.file.size, 0);
        let uploadedSoFar = 0;

        const handleProgress = (chunkBytes: number) => {
            uploadedSoFar += chunkBytes;
            const percentage = Math.round((uploadedSoFar / batchTotalSize) * 100);
            setTotalUploadProgress(Math.min(percentage, 100)); // Cap at 100
        };

        for (const file of filesToProcess) {
            await uploadFile(file, batchTotalSize, handleProgress);
        }

        setIsUploading(false);
    };

    const handleRetryUpload = async (fileId: string) => {
        const fileToRetry = uploadableFiles.find(f => f.id === fileId);
        if (!fileToRetry || isUploading) return;
        
        setIsUploading(true);
        setError(null);
        setIsConfigError(false);

        const batchTotalSize = fileToRetry.file.size;
        let uploadedSoFar = 0;

        const handleProgress = (chunkBytes: number) => {
            uploadedSoFar += chunkBytes;
            const percentage = Math.round((uploadedSoFar / batchTotalSize) * 100);
            setTotalUploadProgress(Math.min(percentage, 100)); // Show progress for the single retry
        };

        await uploadFile(fileToRetry, batchTotalSize, handleProgress);

        setIsUploading(false);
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
                {item.status === 'error' && (
                    <button 
                        onClick={() => handleRetryUpload(item.id)} 
                        disabled={isUploading}
                        className="p-1.5 text-slate-500 hover:bg-slate-200 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        aria-label={`Retry uploading ${item.file.name}`}
                    >
                        <RefreshCwIcon className="w-4 h-4" />
                    </button>
                )}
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
    
    if (loading) return <div className="min-h-screen bg-slate-100 flex items-center justify-center"><p className="text-slate-500 animate-pulse">Loading Printer Profile...</p></div>;
    if (error && !printer) return <div className="min-h-screen bg-slate-100 flex items-center justify-center"><p className="text-red-600 bg-red-100 p-4 rounded-md">{error}</p></div>;
    if (!printer) return <div className="min-h-screen bg-slate-100 flex items-center justify-center"><p className="text-red-600">Could not load printer profile.</p></div>;

    return (
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
            <div className="w-full max-w-lg mx-auto bg-white rounded-xl shadow-lg flex flex-col" style={{ height: 'calc(100vh - 2rem)' }}>
                <div className="p-6 sm:p-8 shrink-0 border-b border-slate-200">
                    <h1 className="text-2xl sm:text-3xl font-bold text-center text-slate-800">{printer.fullName}</h1>
                    <p className="text-center text-slate-500 mt-1">Send your files for printing.</p>
                    
                    <div className="mt-6 bg-slate-50 border border-slate-200 rounded-lg p-4">
                        <p className="text-sm font-medium text-slate-600 text-center">Payment Details</p>
                        <div className="mt-3 text-center">
                            <p className="font-semibold text-blue-900">{printer.bankName}</p>
                            <div className="flex justify-center items-center gap-2 mt-1">
                                <p className="text-xl sm:text-2xl text-slate-700 tracking-wider font-mono">{printer.accountNumber}</p>
                                <button onClick={handleFileCopy} className="p-1.5 text-slate-500 hover:bg-slate-200 rounded-md transition-colors" aria-label="Copy account number">
                                    {copySuccess ? <CheckCircleIcon className="w-5 h-5 text-green-600" /> : <CopyIcon className="w-5 h-5" />}
                                </button>
                            </div>
                        </div>
                         <button onClick={handleBankRedirect} className="mt-4 w-full flex justify-center items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
                            Pay with {printer.bankName} App <ExternalLinkIcon className="w-4 h-4" />
                        </button>
                        {bankRedirectInfo && <p className="text-xs text-center text-slate-500 mt-2">{bankRedirectInfo}</p>}
                    </div>
                </div>

                <div className="flex-grow overflow-y-auto p-6 sm:p-8">
                    {uploadCompleted ? (
                        <div className="text-center p-4 bg-green-50 text-green-800 rounded-lg border border-green-200">
                            <CheckCircleIcon className="w-12 h-12 mx-auto text-green-500" />
                                <h3 className="mt-2 text-lg font-semibold">Upload Successful!</h3>
                                <p className="mt-1 text-sm">Your file(s) have been sent to the printer.</p>
                                <button onClick={() => setUploadableFiles([])} className="mt-4 px-4 py-2 text-sm font-medium text-blue-700 bg-blue-100 rounded-md hover:bg-blue-200">
                                    Send More Files
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                <div>
                                    <label htmlFor="customer-name" className="block text-sm font-medium text-gray-700">Your Name</label>
                                    <input type="text" id="customer-name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm" placeholder="e.g., Ada Okoro" disabled={isUploading} aria-required="true" />
                                </div>

                                <div>
                                    <label htmlFor="file-upload" className="block text-sm font-medium text-gray-700">File(s) to Print</label>
                                    <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-md">
                                        <div className="space-y-1 text-center">
                                            <UploadCloudIcon className="mx-auto h-12 w-12 text-gray-400"/>
                                            <div className="flex text-sm text-gray-600">
                                                <label htmlFor="file-upload" className="relative cursor-pointer bg-white rounded-md font-medium text-blue-600 hover:text-blue-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-blue-500">
                                                    <span>Select file(s)</span>
                                                    <input id="file-upload" name="file-upload" type="file" className="sr-only" multiple onChange={handleFileChange} disabled={isUploading} />
                                                </label>
                                                <p className="pl-1">or drag and drop</p>
                                            </div>
                                            <p className="text-xs text-gray-500">PDF, DOCX, PNG, JPG etc.</p>
                                        </div>
                                    </div>
                                </div>

                                {uploadableFiles.length > 0 && (
                                    <div className="space-y-2">
                                        {uploadableFiles.map(item => <FileStatusItem key={item.id} item={item} />)}
                                    </div>
                                )}
                                
                                {isConfigError && <ConfigurationError />}
                                {error && !isConfigError && <p role="alert" className="text-sm text-red-600 bg-red-50 p-3 rounded-md">{error}</p>}
                                
                                { isUploading && (
                                    <div className="my-4" aria-live="polite">
                                        <div className="flex justify-between mb-1 gap-4">
                                            <span className="text-sm font-medium text-slate-700 truncate">
                                                {currentUploadingFile ? `Uploading batch...` : 'Preparing to upload...'}
                                            </span>
                                            <span className="text-sm font-medium text-slate-700 flex-shrink-0">{totalUploadProgress}%</span>
                                        </div>
                                        <div className="w-full bg-slate-200 rounded-full h-2.5">
                                            <div className="bg-blue-600 h-2.5 rounded-full" style={{ width: `${totalUploadProgress}%` }}></div>
                                        </div>
                                    </div>
                                )}

                                <button
                                    onClick={handleBatchUpload}
                                    disabled={isUploading || !customerName || uploadableFiles.length === 0}
                                    className="w-full flex justify-center items-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-slate-400 disabled:cursor-not-allowed"
                                >
                                    {isUploading ? 'Uploading...' : (hasFailedFiles ? 'Retry Failed Uploads' : 'Send to Printer')}
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CustomerPage;