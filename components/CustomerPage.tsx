import React, { useState, useEffect, ChangeEvent } from 'react';
import { useParams, useLocation } from 'react-router-dom';
import { mockFirestore } from '../services/firebase.mock';
import type { Printer } from '../types';
import { CopyIcon, UploadCloudIcon, CheckCircleIcon, ExternalLinkIcon } from './icons';

// A more comprehensive mapping of common Nigerian bank names to their deep link schemes.
const bankDeepLinks: { [key: string]: string } = {
    // GTBank
    'guaranty trust bank': 'gtworld://',
    'gtbank': 'gtworld://',
    'gtb': 'gtworld://',

    // Kuda
    'kuda bank': 'kudabank://',
    'kuda': 'kudabank://',
    
    // Access Bank
    'access bank': 'accessbank://',
    'access': 'accessbank://',

    // Zenith Bank
    'zenith bank': 'zenithbank://',
    'zenith': 'zenithbank://',

    // First Bank
    'first bank of nigeria': 'firstmonie://',
    'first bank': 'firstmonie://',
    'firstbank': 'firstmonie://',
    'fbn': 'firstmonie://',

    // UBA
    'united bank for africa': 'ubamobile://',
    'uba': 'ubamobile://',

    // OPay
    'opay': 'opay://',

    // PalmPay
    'palmpay': 'palmpay://',

    // Wema Bank
    'alat by wema': 'alat://',
    'wema bank': 'alat://',
    'alat': 'alat://',

    // Stanbic IBTC
    'stanbic ibtc bank': 'stanbic://',
    'stanbic': 'stanbic://',

    // Fidelity Bank
    'fidelity bank': 'fidelity://',
    'fidelity': 'fidelity://',
    
    // Union Bank
    'union bank': 'unionbank://',

    // Sterling Bank
    'sterling bank': 'sterling://',
    'onebank': 'sterling://',

    // Polaris Bank
    'polaris bank': 'polaris://',
    'polaris': 'polaris://',

    // FCMB
    'first city monument bank': 'fcmbmobile://',
    'fcmb': 'fcmbmobile://',
};


const CustomerPage: React.FC = () => {
    const { printerId } = useParams<{ printerId: string }>();
    const location = useLocation();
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
        const searchParams = new URLSearchParams(location.search);
        const dataParam = searchParams.get('data');

        if (dataParam) {
            try {
                const decodedData = JSON.parse(atob(decodeURIComponent(dataParam)));
                if (decodedData.fullName && decodedData.bankName && decodedData.accountNumber && printerId) {
                     const printerData: Printer = {
                        uid: printerId,
                        fullName: decodedData.fullName,
                        bankName: decodedData.bankName,
                        accountNumber: decodedData.accountNumber,
                        email: '',
                        phoneNumber: '',
                        businessAddress: '',
                    };
                    setPrinter(printerData);
                    // Add this printer to the local mock DB so that uploads can be associated with it.
                    mockFirestore.addTempPrinter(printerData);
                } else {
                    throw new Error("Incomplete printer data in URL");
                }
            } catch (e) {
                console.error("Failed to parse printer data from URL", e);
                setError('Invalid or corrupted printer profile link.');
            } finally {
                setLoading(false);
            }
        } else if (printerId) {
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
    
        const normalizedBankName = printer.bankName.toLowerCase().trim();
        let deepLink: string | undefined;
    
        // Improved matching: find the first key that is a substring of the normalized bank name.
        // Sorting keys by length descending helps match "guaranty trust bank" before "gtb".
        const sortedKeys = Object.keys(bankDeepLinks).sort((a, b) => b.length - a.length);
        for (const key of sortedKeys) {
            if (normalizedBankName.includes(key)) {
                deepLink = bankDeepLinks[key];
                break; 
            }
        }
        
        let fallbackTimeout: number;
    
        const handleBlur = () => {
            // The window lost focus, indicating the deep link likely worked or a native prompt appeared.
            clearTimeout(fallbackTimeout);
            window.removeEventListener('blur', handleBlur);
        };
    
        const fallback = () => {
            window.removeEventListener('blur', handleBlur);
            
            // Use the existing copy handler for consistent behavior
            handleFileCopy();

            // Inform the user
            setBankRedirectInfo(`Could not open ${printer.bankName} app. Account number copied!`);
            
            // Clear the message after a few seconds
            setTimeout(() => {
                setBankRedirectInfo(null);
            }, 4000);
        };
    
        if (deepLink) {
            // Listen for the window losing focus
            window.addEventListener('blur', handleBlur);
            // Set a timer that will run the fallback if the app doesn't open
            fallbackTimeout = window.setTimeout(fallback, 2500);
            // Attempt to navigate to the deep link
            window.location.href = deepLink;
        } else {
            // If the bank is not in our deep link list, go straight to the fallback.
            fallback();
        }
    };

    const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            setFiles(Array.from(e.target.files));
        }
        setSuccess(false);
        setError(null);
    };
    
    const handleUpload = async () => {
        if (!printerId || !customerName || files.length === 0) {
            setError('Please provide your name and select at least one file.');
            return;
        }
        setUploading(true);
        setError(null);

        try {
            await Promise.all(files.map(file => 
                mockFirestore.createJob(printerId, customerName, file)
            ));
            
            setSuccess(true);
            setCustomerName('');
            setFiles([]);
            setTimeout(() => setSuccess(false), 6000);

        } catch (err: any) {
            setError(err.message || 'An unexpected error occurred during upload.');
        } finally {
            setUploading(false);
        }
    };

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
                                            {files.map((file, index) => <li key={index}>{file.name}</li>)}
                                        </ul>
                                    </div>
                                )}

                                {error && <p role="alert" className="text-sm text-red-600 bg-red-50 p-3 rounded-md">{error}</p>}
                                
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