import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { uploadReceipt } from '../services/appwrite';
import { UploadCloudIcon, SpinnerIcon, CheckCircleIcon } from './icons';
import toast from 'react-hot-toast';

const PaymentPage: React.FC = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { receiptId, printerName } = location.state || {};
    const [file, setFile] = useState<File | null>(null);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadSuccess, setUploadSuccess] = useState(false);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            setFile(e.target.files[0]);
        }
    };

    const handleUpload = async () => {
        if (!file || !receiptId) return;
        setIsUploading(true);
        try {
            await uploadReceipt(receiptId, file);
            setIsUploading(false);
            setUploadSuccess(true);
            toast.success('Receipt uploaded successfully!');
            setTimeout(() => navigate('/'), 2000);
        } catch (error) {
            setIsUploading(false);
            toast.error('Failed to upload receipt.');
        }
    };

    if (!receiptId) {
        return (
            <div className="min-h-screen bg-slate-100 dark:bg-slate-900 flex items-center justify-center">
                <p className="text-red-600">Invalid payment request.</p>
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
            <div className="w-full max-w-md p-8 space-y-6 bg-white dark:bg-slate-800 rounded-lg shadow-lg">
                <h1 className="text-2xl font-bold text-center">Upload Payment Receipt</h1>
                <p className="text-center text-slate-600 dark:text-slate-400">
                    Please upload a screenshot or photo of your payment receipt for {printerName}.
                </p>
                <div className="flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 dark:border-slate-600 border-dashed rounded-md">
                    <div className="space-y-1 text-center">
                        <UploadCloudIcon className="mx-auto h-12 w-12 text-gray-400 dark:text-slate-500" />
                        <div className="flex text-sm text-gray-600 dark:text-slate-400">
                            <label htmlFor="file-upload" className="relative cursor-pointer bg-white dark:bg-slate-800 rounded-md font-medium text-blue-600 hover:text-blue-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-blue-500">
                                <span>Select a file</span>
                                <input id="file-upload" name="file-upload" type="file" className="sr-only" onChange={handleFileChange} accept="image/*" />
                            </label>
                            <p className="pl-1">or drag and drop</p>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-slate-500">PNG, JPG, GIF up to 10MB</p>
                    </div>
                </div>
                {file && (
                    <div className="text-center">
                        <p className="font-medium">{file.name}</p>
                    </div>
                )}
                <button
                    onClick={handleUpload}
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