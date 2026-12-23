import React, { useState } from 'react';
import { SpinnerIcon } from './icons';

interface RequestPaymentModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (amount: number) => void;
    customerName: string;
    isLoading: boolean;
}

const RequestPaymentModal: React.FC<RequestPaymentModalProps> = ({ isOpen, onClose, onSubmit, customerName, isLoading }) => {
    const [amount, setAmount] = useState('');
    const platformCharge = 150; // As per instructions

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const numericAmount = parseFloat(amount);
        if (!isNaN(numericAmount) && numericAmount > 0) {
            onSubmit(numericAmount + platformCharge);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
            <div className="card shadow-xl w-full max-w-sm">
                <div className="p-6 border-b border-border dark:border-slate-700">
                    <h3 className="text-xl font-semibold text-slate-900 dark:text-white">Request payment</h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        Enter the total amount to request from {customerName}.
                    </p>
                </div>
                <form onSubmit={handleSubmit}>
                    <div className="p-6">
                        <label htmlFor="amount" className="label">
                            Total Amount (NGN)
                        </label>
                        <div className="mt-2 relative">
                            <input
                                id="amount"
                                type="number"
                                value={amount}
                                onChange={(e) => setAmount(e.target.value)}
                                placeholder="e.g., 1500"
                                required
                                className="block w-full px-4 py-3 bg-surface-raised dark:bg-slate-700/50 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                            Includes platform charge of {platformCharge} NGN.
                        </p>
                    </div>
                    <div className="px-6 py-4 bg-surface-raised dark:bg-slate-800/50 flex justify-end gap-3 rounded-b-lg">
                        <button
                            type="button"
                            onClick={onClose}
                            className="btn btn-secondary"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isLoading || !amount}
                            className="btn btn-primary"
                        >
                            {isLoading && <SpinnerIcon className="w-4 h-4 mr-2" />}
                            Send Request
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default RequestPaymentModal;