
import React, { useState, useEffect, ChangeEvent } from 'react';
import { useParams } from 'react-router-dom';
import { mockFirestore } from '../services/firebase.mock';
import type { Printer } from '../types';
import { CopyIcon, UploadCloudIcon, CheckCircleIcon, ExternalLinkIcon } from './icons';

// A mapping of common Nigerian bank names (normalized) to their potential deep link schemes.
const bankDeepLinks: { [key: string]: string } = {
    'gtbank': 'gtworld://',
    'kuda bank': 'kudabank://',
    'access bank': 'accessbank://',
    'zenith bank': 'zenithbank://',
    'first bank': 'firstmonie://',
    'uba': 'ubamobile://',
};

const CustomerPage: React.FC = () => {
    const { printerId } = useParams<{ printerId: string }>();
    const [printer, setPrinter] = useState<Printer | null>(null);
    const [customerName, setCustomerName] = useState('');
    const [files, setFiles] = useState<File[]>([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);
    const [copySuccess, setCopySuccess] = useState(false);
    const [bankRedirectInfo, setBankRedirectInfo] = useState<string | null>(null);

    useEffect(() => {
        if (!printerId) return;
        setLoading(true);
        mockFirestore.getPrinter(printerId)
            .then(data => {
                if (data) {
                    setPrinter(data);
                } else {
                    setError('Printer profile not found.');
                }
            })
            .finally(() => setLoading(false));
    }, [printerId]);

    const handleFileCopy = () => {
        if (!printer) return;
        navigator.clipboard.writeText(printer.accountNumber);
        setCopySuccess(true);
        setTimeout(() => setCopySuccess(false), 2000);
    };
    
    const handleBankRedirect = () => {
        if (!printer) return;
        
        const normalizedBankName = printer.bankName.toLowerCase().trim();
        const deepLink = bankDeepLinks[normalizedBankName];

        const fallback = () => {
            navigator.clipboard.writeText(printer.accountNumber);
            setCopySuccess(true);
            setBankRedirectInfo(`Could not open ${printer.bankName} app. Account number copied!`);
            setTimeout(() => {
                setBankRedirectInfo(null);
            }, 3000);
        };

        if (deepLink) {
            window.location.href = deepLink;
            // This is a heuristic: if the user is still on the page after a short delay,
            // we assume the deep link failed to open the external app.
            setTimeout(() => {
                if (!document.hidden) {
                    fallback();
                }
            }, 1200);
        } else {
            // Execute fallback if the bank isn't in our deep link list
            fallback();
        }
    };

    const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            setFiles(Array.from(e.target.files));
        }
    };
    
    const handleUpload = async () => {
        if (!printerId || !customerName || files.length === 0) {
            setError('Please enter your name and select at least one file.');
            return;
        }
        setUploading(true);
        setError(null);

        try {
            await Promise.all(files.map(file => mockFirestore.createJob(printerId, customerName, file)));
            setSuccess(true);
        } catch (err: any) {
            setError(err.message || 'An error occurred during upload.');
        } finally {
            setUploading(false);
        }
    };

    if (loading) {
        return <div className="flex items-center justify-center min-h-screen">Loading Profile...</div>;
    }
    if (error && !printer) {
        return <div className="flex items-center justify-center min-h-screen text-red-500">{error}</div>;
    }
    if (!printer) {
        return null;
    }

    return (
        <div className="bg-slate-100 min-h-screen flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-6 space-y-6">
                
                {success ? (
                     <div className="text-center py-10">
                        <CheckCircleIcon className="w-16 h-16 text-green-500 mx-auto mb-4" />
                        <h2 className="text-2xl font-bold text-slate-800">Files Sent!</h2>
                        <p className="text-gray-600 mt-2">Your files have been successfully sent to {printer.fullName}.</p>
                    </div>
                ) : (
                <>
                    <div className="text-center">
                        <h1 className="text-3xl font-bold text-slate-800">{printer.fullName}</h1>
                        <p className="text-gray-500">Send files for printing</p>
                    </div>

                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center space-y-2">
                        <p className="text-sm font-medium text-blue-800">Pay to:</p>
                        
                        <button 
                            onClick={handleBankRedirect}
                            className="w-full text-lg font-bold text-slate-900 bg-white border border-blue-200 rounded-md py-2 px-4 flex items-center justify-center gap-2 hover:bg-blue-100 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
                            aria-label={`Open ${printer.bankName} app`}
                        >
                            {printer.bankName}
                            <ExternalLinkIcon className="w-4 h-4 text-slate-500" />
                        </button>
                        
                        <button onClick={handleFileCopy} className="inline-flex items-center gap-2 bg-white px-3 py-1.5 rounded-md text-slate-700 hover:bg-blue-100 transition-colors border border-blue-200 focus:outline-none focus:ring-2 focus:ring-blue-500">
                            <span className="text-xl font-mono tracking-widest">{printer.accountNumber}</span>
                            {copySuccess ? <CheckCircleIcon className="w-5 h-5 text-green-500"/> : <CopyIcon className="w-5 h-5" />}
                        </button>
                        
                        {bankRedirectInfo && <p className="text-xs text-blue-700 mt-2">{bankRedirectInfo}</p>}
                    </div>

                    <div className="space-y-4">
                        <div>
                            <label htmlFor="customerName" className="block text-sm font-medium text-gray-700">Your Name</label>
                            <input
                                type="text"
                                id="customerName"
                                value={customerName}
                                onChange={(e) => setCustomerName(e.target.value)}
                                required
                                className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                                placeholder="e.g. John Doe"
                            />
                        </div>
                        <div>
                           <label htmlFor="file-upload" className="block text-sm font-medium text-gray-700 mb-1">Select File(s)</label>
                           <label htmlFor="file-upload" className="relative cursor-pointer bg-white rounded-md font-medium text-blue-600 hover:text-blue-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-blue-500 border-2 border-dashed border-gray-300 flex justify-center items-center h-32 p-4">
                                <div className="text-center">
                                    <UploadCloudIcon className="mx-auto h-12 w-12 text-gray-400"/>
                                    <p className="text-sm text-gray-600">
                                      {files.length > 0 ? `${files.length} file(s) selected` : "Click to upload"}
                                    </p>
                                    <input id="file-upload" name="file-upload" type="file" multiple className="sr-only" onChange={handleFileChange} />
                                </div>
                            </label>
                        </div>
                    </div>
                    
                    {files.length > 0 && (
                        <ul className="text-sm text-gray-600 list-disc list-inside space-y-1">
                            {files.map(f => <li key={f.name} className="truncate">{f.name}</li>)}
                        </ul>
                    )}
                    
                    {error && <p className="text-sm text-red-600 text-center">{error}</p>}

                    <button
                        onClick={handleUpload}
                        disabled={uploading || !customerName || files.length === 0}
                        className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-blue-400 disabled:cursor-not-allowed"
                    >
                        {uploading ? 'Sending...' : 'Send Files'}
                    </button>
                </>
                )}
            </div>
        </div>
    );
};

export default CustomerPage;
