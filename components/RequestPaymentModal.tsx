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
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
            <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full max-w-sm">
                <div className="p-6 border-b border-slate-200 dark:border-slate-700">
                    <h3 className="text-xl font-semibold text-slate-900 dark:text-white">Request Payment</h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        Enter the total amount to request from {customerName}.
                    </p>
                </div>
                <form onSubmit={handleSubmit}>
                    <div className="p-6">
                        <label htmlFor="amount" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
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
                                className="block w-full px-4 py-3 bg-slate-50 dark:bg-slate-700/50 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                            Includes platform charge of {platformCharge} NGN.
                        </p>
                    </div>
                    <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 flex justify-end gap-3 rounded-b-lg">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 border border-slate-300 dark:border-slate-600 rounded-md"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isLoading || !amount}
                            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-slate-400 flex items-center"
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