import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { uploadReceipt, getReceipt, getPublicPrinter, ensureCustomerSession, ApiError } from '../services/appwrite';
import { checkFileBeforeUpload } from '../shared/validation.js';
import { UploadCloudIcon, SpinnerIcon, CheckIcon, CopyIcon, ArrowLeftIcon, FileTextIcon } from './icons';
import { PaymentReceiptPrinter } from './easy/PaymentReceiptPrinter';
import ThemeToggleButton from './ThemeToggleButton';
import { formatBytes } from '../services/files';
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

    const [copied, setCopied] = useState(false);
    const [dragOver, setDragOver] = useState(false);

    const pick = (picked: File | undefined) => {
        if (!picked) return;
        const problem = checkFileBeforeUpload(picked);
        if (problem) {
            toast.error(problem);
            return;
        }
        setFile(picked);
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        pick(e.target.files?.[0]);
        e.target.value = '';
    };

    const naira = (n?: number) => (typeof n === 'number' ? `₦${n.toLocaleString('en-NG', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}` : '—');

    const handleUpload = async () => {
        if (!file || !receiptId) return;
        setIsUploading(true);
        try {
            await uploadReceipt(receiptId, file);
            setIsUploading(false);
            setUploadSuccess(true);

        } catch (error) {
            setIsUploading(false);
            toast.error(error instanceof ApiError ? error.message : 'Failed to upload receipt.', { duration: 3000 });
        }
    };

    const previewUrl = React.useMemo(() => (file && file.type.startsWith('image/') ? URL.createObjectURL(file) : null), [file]);
    useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

    const ConfirmationModal = () => (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
            <div className="card w-full max-w-sm p-6 shadow-xl animate-enter">
                <h3 id="confirm-title" className="text-lg font-semibold text-slate-900 dark:text-white">Send this receipt?</h3>
                {previewUrl && <img src={previewUrl} alt="Receipt preview" className="mt-4 max-h-48 w-full object-contain rounded-lg bg-slate-50 dark:bg-slate-900" />}
                <p className="mt-4 text-sm text-slate-600 dark:text-slate-400">
                    {printerName} will check it against your transfer of <span className="font-medium text-slate-900 dark:text-white num">{naira(amount)}</span>. You can't change it after sending.
                </p>
                <div className="mt-6 flex justify-end gap-2">
                    <button onClick={() => setIsConfirmModalOpen(false)} className="btn btn-secondary">Cancel</button>
                    <button onClick={() => { setIsConfirmModalOpen(false); handleUpload(); }} className="btn btn-primary">Yes, Submit</button>
                </div>
            </div>
        </div>
    );

    const shell = (children: React.ReactNode) => (
        <div className="min-h-screen flex flex-col">
            <header className="flex items-center justify-between h-16 px-4 sm:px-8">
                {printerId
                    ? <button onClick={() => navigate(`/p/${printerId}`)} className="btn btn-ghost btn-sm -ml-2"><ArrowLeftIcon className="w-[18px] h-[18px]" /> {printerName || 'Printer'}</button>
                    : <span />}
                <ThemeToggleButton />
            </header>
            <main className="flex-grow flex items-start sm:items-center justify-center px-4 pb-10">{children}</main>
        </div>
    );

    if (!receiptId || loadError) {
        return shell(<p role="alert" className="max-w-sm text-sm text-red-700 bg-red-50 dark:bg-red-900/20 dark:text-red-300 p-4 rounded-lg">{loadError || 'This payment link is not valid.'}</p>);
    }

    if (uploadSuccess) {
        return shell(
            <div className="w-full max-w-sm flex flex-col items-center animate-enter">
                <PaymentReceiptPrinter
                    status="completed"
                    merchant={printerName || 'Printer'}
                    merchantSubtext="Paid by bank transfer"
                    orderNumber={`#${receiptId.slice(-6).toUpperCase()}`}
                    date={new Date()}
                    items={[{ name: 'Printing', price: naira(amount) }]}
                    total={naira(amount)}
                    currency="₦"
                    paymentMethod="Bank transfer"
                    message="Receipt sent to the printer"
                    statusTitle="Receipt sent"
                    statusSubtitle={`${printerName || 'The printer'} will confirm your payment`}
                    showActions={false}
                    showBarcode={false}
                />
                {printerId && <button onClick={() => navigate(`/p/${printerId}`)} className="btn btn-secondary mt-6">Back to {printerName || 'the printer'}</button>}
            </div>
        );
    }

    return shell(
        <div className="w-full max-w-md animate-enter">
            {isConfirmModalOpen && <ConfirmationModal />}
            <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-slate-900 dark:text-white">Send your payment receipt</h1>
            <p className="mt-2 text-slate-600 dark:text-slate-400">
                Transfer <span className="font-medium text-slate-900 dark:text-white num">{naira(amount)}</span> to {printerName}, then upload a screenshot of the transfer.
            </p>

            <div className="card p-5 mt-6">
                <p className="text-sm text-slate-500 dark:text-slate-400">Amount</p>
                <p className="mt-1 text-[32px] leading-none font-semibold text-slate-900 dark:text-white num">{naira(amount)}</p>
                <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-500 dark:text-slate-400">Pay to</p>
                    <div className="mt-1 flex items-center gap-2">
                        <p className="text-xl font-mono font-medium tracking-wider text-slate-900 dark:text-white num">{accountNumber}</p>
                        <button aria-label={copied ? 'Copied' : 'Copy account number'} onClick={() => {
                            if (accountNumber) navigator.clipboard.writeText(accountNumber).catch(() => {});
                            setCopied(true); window.setTimeout(() => setCopied(false), 1600);
                        }} className="btn btn-ghost btn-icon">
                            {copied ? <CheckIcon className="w-[18px] h-[18px] text-green-600" /> : <CopyIcon className="w-[18px] h-[18px]" />}
                        </button>
                    </div>
                    {details.accountName && <p className="text-sm text-slate-700 dark:text-slate-300">{details.accountName}</p>}
                </div>
                {details.status === 'confirmed' && <p className="mt-4 text-sm text-green-700 dark:text-green-400">The printer has already confirmed this payment.</p>}
            </div>

            <label
                htmlFor="file-upload"
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => { e.preventDefault(); setDragOver(false); pick(e.dataTransfer.files?.[0]); }}
                className={`mt-4 flex flex-col items-center justify-center gap-1 h-32 px-6 rounded-xl border border-dashed text-center cursor-pointer transition-colors ${
                    dragOver ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-slate-300 bg-slate-50 hover:border-slate-400 hover:bg-white dark:border-slate-600 dark:bg-slate-900 dark:hover:border-slate-500'
                }`}
            >
                <UploadCloudIcon className="w-6 h-6 text-slate-400" />
                <span className="mt-1 text-sm text-slate-700 dark:text-slate-200"><span className="font-medium text-blue-600 dark:text-blue-400">Choose the receipt</span> or drop it here</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">PNG, JPG, WEBP or PDF · up to 25 MB</span>
                <input id="file-upload" name="file-upload" type="file" className="sr-only" onChange={handleFileChange} accept="image/jpeg,image/png,image/webp,application/pdf" />
            </label>

            {file && (
                <div className="mt-3 flex items-center gap-3 h-14 px-3 rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900 animate-sheet-in">
                    <FileTextIcon className="w-5 h-5 shrink-0 text-slate-400" />
                    <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{file.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 num">{formatBytes(file.size)}</p>
                    </div>
                </div>
            )}

            <button onClick={() => setIsConfirmModalOpen(true)} disabled={!file || isUploading} className="btn btn-primary btn-lg w-full mt-6">
                {isUploading ? <><SpinnerIcon className="w-4 h-4" /> Sending</> : 'Upload Receipt'}
            </button>
        </div>
    );
};

export default PaymentPage;