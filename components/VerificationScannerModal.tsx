import React, { useEffect, useRef, useState } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { PrintJob } from '../types';
import { storage, UPLOADS_BUCKET_ID } from '../services/appwrite';
import { CheckCircleIcon, AlertTriangleIcon, UserIcon } from './icons';
import toast from 'react-hot-toast';

interface VerificationScannerModalProps {
    isOpen: boolean;
    onClose: () => void;
    onVerify: () => void;
    job: PrintJob;
}

const VerificationScannerModal: React.FC<VerificationScannerModalProps> = ({ isOpen, onClose, onVerify, job }) => {
    const [scanResult, setScanResult] = useState<'pending' | 'success' | 'error'>('pending');
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [scannedPhotoUrl, setScannedPhotoUrl] = useState<string | null>(null);
    const scannerRef = useRef<Html5QrcodeScanner | null>(null);

    useEffect(() => {
        if (isOpen && scanResult === 'pending') {
            // Small delay to ensure DOM is ready
            const timer = setTimeout(() => {
                const scanner = new Html5QrcodeScanner(
                    "reader",
                    { fps: 10, qrbox: 250 },
                    /* verbose= */ false
                );

                scanner.render(onScanSuccess, onScanFailure);
                scannerRef.current = scanner;
            }, 100);

            return () => clearTimeout(timer);
        }

        return () => {
            if (scannerRef.current) {
                scannerRef.current.clear().catch(console.error);
            }
        };
    }, [isOpen, scanResult]);

    const onScanSuccess = (decodedText: string, decodedResult: any) => {
        try {
            const data = JSON.parse(decodedText);

            // Check if this QR is for this job
            if (data.type === 'remote_verification' && data.jobIds && Array.isArray(data.jobIds)) {
                if (data.jobIds.includes(job.id)) {
                    if (scannerRef.current) {
                        scannerRef.current.clear();
                    }

                    // Fallback logic: If job doesn't have photoUrl (DB update failed), check QR payload
                    if (!job.customerPhotoUrl && data.photoId) {
                        const fallbackUrl = storage.getFileView(UPLOADS_BUCKET_ID, data.photoId).toString();
                        setScannedPhotoUrl(fallbackUrl);
                    } else {
                        setScannedPhotoUrl(job.customerPhotoUrl || null);
                    }

                    setScanResult('success');
                    toast.success("QR Code Matched!");
                } else {
                    setErrorMessage("This pass is for a different job.");
                    toast.error("Invalid QR for this job.");
                }
            } else {
                setErrorMessage("Invalid QR code format.");
            }
        } catch (e) {
            setErrorMessage("Could not parse QR code.");
        }
    };

    const onScanFailure = (error: any) => {
        // Handle scan failure, usually best to ignore until success
    };

    const handleConfirm = () => {
        onVerify();
        onClose();
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh]">
                <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center">
                    <h3 className="text-lg font-bold text-slate-800 dark:text-white">Verify Customer Identity</h3>
                    <button onClick={onClose} className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200">
                        Close
                    </button>
                </div>

                <div className="p-6 flex-grow overflow-y-auto">
                    {scanResult === 'pending' && (
                        <div className="space-y-4">
                            <div id="reader" className="w-full"></div>
                            {errorMessage && (
                                <div className="p-3 bg-red-100 text-red-700 rounded-lg flex items-center gap-2">
                                    <AlertTriangleIcon className="w-5 h-5" />
                                    <span>{errorMessage}</span>
                                </div>
                            )}
                            <p className="text-center text-sm text-slate-500">
                                Ask the customer to show their "Verification Pass" QR code.
                            </p>
                        </div>
                    )}

                    {scanResult === 'success' && (
                        <div className="flex flex-col items-center space-y-6 animate-in zoom-in duration-300">
                            <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center">
                                <CheckCircleIcon className="w-10 h-10" />
                            </div>
                            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Matched!</h2>

                            <div className="w-full bg-slate-50 dark:bg-slate-700/50 p-4 rounded-xl border border-slate-200 dark:border-slate-600">
                                <p className="text-sm text-slate-500 dark:text-slate-400 mb-2">Customer Verification Photo</p>
                                {job.customerPhotoUrl ? (
                                    <div className="aspect-[3/4] w-full bg-black rounded-lg overflow-hidden">
                                        <img
                                            src={job.customerPhotoUrl}
                                            alt="Customer Selfie"
                                            className="w-full h-full object-cover"
                                        />
                                    </div>
                                ) : (
                                    <div className="aspect-square w-full bg-slate-200 dark:bg-slate-600 rounded-lg flex items-center justify-center">
                                        <UserIcon className="w-16 h-16 text-slate-400" />
                                        <p className="text-slate-500 ml-2">No photo available</p>
                                    </div>
                                )}
                            </div>

                            <p className="text-center text-slate-600 dark:text-slate-300">
                                Verify the face matches the customer.
                            </p>

                            <button
                                onClick={handleConfirm}
                                className="w-full py-3 bg-green-600 hover:bg-green-700 text-white font-bold rounded-lg shadow-lg transition-transform active:scale-95"
                            >
                                Verify Identity & Complete Job
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default VerificationScannerModal;
