import React, { useState, useEffect, ChangeEvent } from 'react';
import { useParams, useLocation } from 'react-router-dom';
import { getPrinter, createJob } from '../services/supabase';
import type { Printer } from '../types';
import { CopyIcon, UploadCloudIcon, CheckCircleIcon, ExternalLinkIcon } from './icons';
import { findBank } from '../services/bankInfo';


const CustomerPage: React.FC = () => {
    const { printerId } = useParams<{ printerId: string }>();
    const location = useLocation();
    const [printer, setPrinter] = useState<Printer | null>(null);
    const [customerName, setCustomerName] = useState('');
    const [files, setFiles] = useState<File[]>([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [uploadState, setUploadState] = useState<{ progress: number; message: string }>({ progress: 0, message: '' });
    const [error, setError] = useState<string | null>(null);
    const [isConfigError, setIsConfigError] = useState(false);
    const [success, setSuccess] = useState(false);
    const [copySuccess, setCopySuccess] = useState(false);
    const [bankRedirectInfo, setBankRedirectInfo] = useState<string | null>(null);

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
        
        // If all data is in the URL, we can render immediately without a DB fetch.
        // This makes the QR code flow faster.
        if (printerId && fullName && bankName && accountNumber) {
            const printerData: Printer = {
                uid: printerId,
                fullName,
                bankName,
                accountNumber,
                email: '', // Not needed on customer page
                phoneNumber: '',
                businessAddress: '',
            };
            setPrinter(printerData);
            setLoading(false);
        } else if (printerId) {
            // Fallback for direct links: fetch from database.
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

        // Immediately copy the account number as the primary action.
        navigator.clipboard.writeText(printer.accountNumber).catch(err => {
            console.error('Failed to copy account number:', err);
        });
        setCopySuccess(true); 

        const bankDetails = findBank(printer.bankName);

        if (!bankDetails) {
            setBankRedirectInfo(`Auto-open is not supported for ${printer.bankName}, but the account number has been copied.`);
            setTimeout(() => setCopySuccess(false), 3000);
            return;
        }

        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
        if (isIOS) {
            if (bankDetails.iosLink) {
                setBankRedirectInfo(`Account number copied. Continue to the App Store to open ${bankDetails.name}.`);
                window.location.href = bankDetails.iosLink;
            } else {
                setBankRedirectInfo(`Account number copied. Please open your banking app manually.`);
                setTimeout(() => setCopySuccess(false), 3000);
            }
            return;
        }
        
        if (bankDetails.deepLink) {
            setBankRedirectInfo(`Copied! Trying to open your ${bankDetails.name} app...`);
            
            const deepLink = bankDetails.deepLink;
            let fallbackTimeout: number;

            const cleanup = () => {
                clearTimeout(fallbackTimeout);
                document.removeEventListener('visibilitychange', handleVisibilityChange);
            };

            const handleVisibilityChange = () => {
                if (document.visibilityState === 'hidden') {
                    cleanup();
                    setTimeout(() => {
                        setBankRedirectInfo(null);
                        setCopySuccess(false);
                    }, 1500);
                }
            };
            
            const executeFallback = () => {
                cleanup();
                setBankRedirectInfo(`Couldn't open the app. Use the copied account number to complete the payment.`);
                setTimeout(() => {
                    setBankRedirectInfo(null);
                    setCopySuccess(false);
                }, 5000);
            };

            document.addEventListener('visibilitychange', handleVisibilityChange);
            fallbackTimeout = window.setTimeout(executeFallback, 2500);
            window.location.href = deepLink;
        } else {
            setBankRedirectInfo(`Account number copied. Please open your banking app manually.`);
            setTimeout(() => setCopySuccess(false), 3000);
        }
    };


    const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            setFiles(Array.from(e.target.files));
        }
        setSuccess(false);
        setError(null);
        setIsConfigError(false);
    };
    
    const handleUpload = async () => {
        if (!printerId || !customerName || files.length === 0) {
            setError('Please provide your name and select at least one file.');
            return;
        }
        setUploading(true);
        setError(null);
        setIsConfigError(false);
        setUploadState({ progress: 0, message: 'Initializing upload...' });

        try {
            const totalFiles = files.length;
            for (let i = 0; i < totalFiles; i++) {
                const file = files[i];
                
                // Update message before starting upload of this file
                setUploadState(prevState => ({
                    ...prevState,
                    message: `Uploading file ${i + 1} of ${totalFiles}: ${file.name}`
                }));
                
                await createJob(printerId, customerName, file);

                // Update progress *after* successful upload of this file
                const newProgress = ((i + 1) / totalFiles) * 100;
                setUploadState(prevState => ({
                    ...prevState,
                    progress: newProgress,
                }));
            }
            
            setUploadState({ progress: 100, message: 'Finalizing...' });
            setSuccess(true);
            setCustomerName('');
            setFiles([]);
        } catch (err: any) {
            setUploadState({ progress: 0, message: '' }); // Reset on error
            if (err.message && err.message.includes('server configuration (CORS) or storage access policy')) {
                setIsConfigError(true);
                setError(null);
            } else {
                setError(err.message || 'An unexpected error occurred during upload.');
                setIsConfigError(false);
            }
        } finally {
            setUploading(false);
        }
    };

    const ConfigurationError = () => (
        <div role="alert" className="text-sm text-amber-800 bg-amber-50 p-4 rounded-md border border-amber-200">
            <h4 className="font-bold">Configuration Needed</h4>
            <p className="mt-1">
                The file upload failed due to a Supabase configuration issue, not an app bug. This usually means the app's URL hasn't been added to the allowed origins (CORS) in your Supabase Storage settings.
            </p>
            <p className="mt-2">
                <strong>Action:</strong> Please check your <a href="https://supabase.com/dashboard" target="_blank" rel="noopener noreferrer" className="font-medium underline hover:text-amber-900">Supabase Dashboard</a> under <strong>Storage &gt; Buckets &gt; uploads &gt; Bucket settings</strong> to configure CORS and Storage Policies.
            </p>
        </div>
    );

    if (loading) {
        return <div className="min-h-screen bg-slate-100 flex items-center justify-center"><p className="text-slate-500 animate-pulse">Loading Printer Profile...</p></div>;
    }

    if (error && !printer) {
        return <div className="min-h-screen bg-slate-100 flex items-center justify-center"><p className="text-red-600 bg-red-100 p-4 rounded-md">{error}</p></div>;
    }

    if (!printer) {
        return <div className="min-h-screen bg-slate-100 flex items-center justify-center"><p className="text-red-600">Could not load printer profile.</p></div>;
    }

    return (
        <div className="min-h-screen bg-slate-100 flex flex-col justify-center items-center p-4">
            <div className="w-full max-w-lg mx-auto bg-white rounded-xl shadow-lg overflow-hidden">
                <div className="p-6 sm:p-8">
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
                         <button 
                            onClick={handleBankRedirect}
                            className="mt-4 w-full flex justify-center items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                        >
                            Pay with {printer.bankName} App <ExternalLinkIcon className="w-4 h-4" />
                        </button>
                        {bankRedirectInfo && <p className="text-xs text-center text-slate-500 mt-2">{bankRedirectInfo}</p>}
                    </div>

                    <div className="mt-8">
                        {success ? (
                            <div className="text-center p-4 bg-green-50 text-green-800 rounded-lg border border-green-200">
                                <CheckCircleIcon className="w-12 h-12 mx-auto text-green-500" />
                                <h3 className="mt-2 text-lg font-semibold">Upload Successful!</h3>
                                <p className="mt-1 text-sm">Your file(s) have been sent to the printer.</p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                <div>
                                    <label htmlFor="customer-name" className="block text-sm font-medium text-gray-700">Your Name</label>
                                    <input
                                        type="text"
                                        id="customer-name"
                                        value={customerName}
                                        onChange={(e) => setCustomerName(e.target.value)}
                                        className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                                        placeholder="e.g., Ada Okoro"
                                        disabled={uploading}
                                        aria-required="true"
                                    />
                                </div>

                                <div>
                                    <label htmlFor="file-upload" className="block text-sm font-medium text-gray-700">File(s) to Print</label>
                                    <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-md">
                                        <div className="space-y-1 text-center">
                                            <UploadCloudIcon className="mx-auto h-12 w-12 text-gray-400"/>
                                            <div className="flex text-sm text-gray-600">
                                                <label htmlFor="file-upload" className="relative cursor-pointer bg-white rounded-md font-medium text-blue-600 hover:text-blue-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-blue-500">
                                                    <span>Upload file(s)</span>
                                                    <input id="file-upload" name="file-upload" type="file" className="sr-only" multiple onChange={handleFileChange} disabled={uploading} />
                                                </label>
                                                <p className="pl-1">or drag and drop</p>
                                            </div>
                                            <p className="text-xs text-gray-500">PDF, DOCX, PNG, JPG etc.</p>
                                        </div>
                                    </div>
                                </div>

                                {files.length > 0 && (
                                    <div className="text-sm text-slate-600">
                                        <p className="font-medium">Selected files:</p>
                                        <ul className="list-disc list-inside mt-1 space-y-1" aria-label="Selected files">
                                            {files.map((file, index) => <li key={index} className="truncate">{file.name}</li>)}
                                        </ul>
                                    </div>
                                )}

                                {isConfigError && <ConfigurationError />}
                                {error && !isConfigError && <p role="alert" className="text-sm text-red-600 bg-red-50 p-3 rounded-md">{error}</p>}
                                
                                {uploading && (
                                    <div className="my-4" aria-live="polite">
                                        <div className="flex justify-between mb-1 gap-4">
                                            <span className="text-sm font-medium text-slate-700 truncate" title={uploadState.message}>
                                                {uploadState.message}
                                            </span>
                                            <span className="text-sm font-medium text-slate-700 flex-shrink-0">{Math.round(uploadState.progress)}%</span>
                                        </div>
                                        <div className="w-full bg-slate-200 rounded-full h-2.5">
                                            <div 
                                                className="bg-blue-600 h-2.5 rounded-full transition-all duration-300 ease-linear" 
                                                style={{ width: `${uploadState.progress}%` }}
                                            ></div>
                                        </div>
                                    </div>
                                )}

                                <button
                                    onClick={handleUpload}
                                    disabled={uploading || !customerName || files.length === 0}
                                    className="w-full flex justify-center items-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-slate-400 disabled:cursor-not-allowed"
                                >
                                    {uploading ? 'Uploading...' : 'Send to Printer'}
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