import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { uploadReceipt, getReceipt, getPublicPrinter, ensureCustomerSession, ApiError } from '../services/appwrite';
import { checkFileBeforeUpload } from '../shared/validation.js';
import { UploadCloudIcon, SpinnerIcon, CheckCircleIcon, AlertTriangleIcon, CopyIcon } from './icons';
import toast from 'react-hot-toast';

const PaymentPage: React.FC = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const params = useParams<{ receiptId: string }>();
    const state = location.state || {};
    const receiptId: string | undefined = state.receiptId || params.receiptId;
    // Details come from navigation state when opened from a notification; otherwise load them.
    const [details, setDetails] = useState<{ printerName?: string; amount?: number; accountNumber?: string; accountName?: string; printerId?: string; status?: string }>(
        { printerName: state.printerName, amount: state.amount, accountNumber: state.accountNumber, printerId: state.printerId },
    );
    const [loadError, setLoadError] = useState<string | null>(null);
    const { printerName, amount, accountNumber, printerId } = details;

    useEffect(() => {
        if (!receiptId) return;
        let cancelled = false;
        (async () => {
            try {
                await ensureCustomerSession();
                const receipt: any = await getReceipt(receiptId);
                const printer = await getPublicPrinter(receipt.printerId);
                if (cancelled) return;
                // Always use the server's account details, even if the link carried others.
                setDetails({
                    printerName: printer?.fullName || receipt.printerName,
                    amount: receipt.amount,
                    accountNumber: printer?.accountNumber,
                    accountName: printer?.accountName,
                    printerId: receipt.printerId,
                    status: receipt.status,
                });
            } catch {
                if (!cancelled) setLoadError('This payment request could not be found. It may have expired.');
            }
        })();
        return () => { cancelled = true; };
    }, [receiptId]);
    const [file, setFile] = useState<File | null>(null);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadSuccess, setUploadSuccess] = useState(false);
    const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            const picked = e.target.files[0];
            const problem = checkFileBeforeUpload(picked);
            if (problem) {
                toast.error(problem);
                return;
            }
            setFile(picked);
        }
    };

    const handleUpload = async () => {
        if (!file || !receiptId) return;
        setIsUploading(true);
        try {
            await uploadReceipt(receiptId, file);
            setIsUploading(false);
            setUploadSuccess(true);
            toast.success('Receipt uploaded successfully!', { duration: 2000 });
            setTimeout(() => navigate(`/p/${printerId}`), 2000);
        } catch (error) {
            setIsUploading(false);
            toast.error(error instanceof ApiError ? error.message : 'Failed to upload receipt.', { duration: 3000 });
        }
    };

    const ConfirmationModal = () => (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
            <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full max-w-sm text-center p-6">
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">Confirm Upload</h3>
                {file && (
                    <img src={URL.createObjectURL(file)} alt="Receipt Preview" className="mt-4 max-h-48 w-auto mx-auto rounded-md" />
                )}
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-4">
                    You are about to upload this receipt for the amount of <span className="font-bold">{amount} NGN</span>. This action cannot be undone.
                </p>
                <div className="mt-6 flex justify-center gap-3">
                    <button
                        onClick={() => setIsConfirmModalOpen(false)}
                        className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 border border-slate-300 dark:border-slate-600 rounded-md"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={() => {
                            setIsConfirmModalOpen(false);
                            handleUpload();
                        }}
                        className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md shadow-sm"
                    >
                        Yes, Submit
                    </button>
                </div>
            </div>
        </div>
    );

    if (!receiptId || loadError) {
        return (
            <div className="min-h-screen bg-slate-100 dark:bg-slate-900 flex items-center justify-center">
                <p className="text-red-600">{loadError || 'Invalid payment request.'}</p>
            </div>
        );
    }

    if (uploadSuccess) {
        return (
            <div className="min-h-screen bg-slate-100 dark:bg-slate-900 flex items-center justify-center text-center">
                <div>
                    <CheckCircleIcon className="w-16 h-16 mx-auto text-green-500" />
                    <h1 className="mt-4 text-2xl font-bold">Upload Successful</h1>
                    <p className="mt-2 text-slate-600">Your receipt has been sent to {printerName}.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-100 dark:bg-slate-900 flex items-center justify-center">
            {isConfirmModalOpen && <ConfirmationModal />}
            <div className="w-full max-w-md p-8 space-y-6 bg-white dark:bg-slate-800 rounded-lg shadow-lg">
                <h1 className="text-2xl font-bold text-center">Upload Payment Receipt</h1>
                <p className="text-center text-slate-600 dark:text-slate-400">
                    Please upload a screenshot or photo of your payment of <span className="font-bold text-blue-600">{amount} NGN</span> for {printerName}.
                </p>
                <div className="mt-6 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg p-4 text-center">
                    <p className="text-sm font-medium text-slate-600 dark:text-slate-300">Account Details</p>
                    <p className="font-semibold text-blue-900 dark:text-blue-300 mt-2">{printerName}</p>
                    <div className="flex justify-center items-center gap-2 mt-1">
                        <p className="text-xl sm:text-2xl text-slate-700 dark:text-slate-200 tracking-wider font-mono">{accountNumber}</p>
                        <button aria-label="Copy account number" onClick={() => {
                            if (accountNumber) navigator.clipboard.writeText(accountNumber);
                            toast.success('Account number copied!', { duration: 2000 });
                        }} className="p-1.5 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-600 rounded-md transition-colors">
                            <CopyIcon className="w-5 h-5" />
                        </button>
                    </div>
                    {details.accountName && <p className="text-sm text-slate-700 dark:text-slate-300 mt-1">Account name: <strong>{details.accountName}</strong></p>}
                    {details.status === 'confirmed' && <p className="mt-2 text-sm font-medium text-green-700">This payment has already been confirmed.</p>}
                </div>
                <div className="flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 dark:border-slate-600 border-dashed rounded-md">
                    <div className="space-y-1 text-center">
                        <UploadCloudIcon className="mx-auto h-12 w-12 text-gray-400 dark:text-slate-500" />
                        <div className="flex text-sm text-gray-600 dark:text-slate-400">
                            <label htmlFor="file-upload" className="relative cursor-pointer bg-white dark:bg-slate-800 rounded-md font-medium text-blue-600 hover:text-blue-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-blue-500">
                                <span>Select a file</span>
                                <input id="file-upload" name="file-upload" type="file" className="sr-only" onChange={handleFileChange} accept="image/jpeg,image/png,image/webp,application/pdf" />
                            </label>
                            <p className="pl-1">or drag and drop</p>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-slate-500">PNG, JPG, WEBP or PDF, up to 25MB</p>
                    </div>
                </div>
                {file && (
                    <div className="text-center">
                        <p className="font-medium">{file.name}</p>
                    </div>
                )}
                <button
                    onClick={() => setIsConfirmModalOpen(true)}
                    disabled={!file || isUploading}
                    className="w-full flex justify-center items-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-slate-400"
                >
                    {isUploading ? <SpinnerIcon className="w-5 h-5" /> : 'Upload Receipt'}
                </button>
            </div>
        </div>
    );
};

export default PaymentPage;