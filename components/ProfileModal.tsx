import React, { useState } from 'react';
import toast from 'react-hot-toast';
import type { Printer } from '../types';
import { updatePrinter, deleteMyAccount, ApiError } from '../services/appwrite';
import { NIGERIAN_BANKS, validateProfile, LIMITS } from '../shared/validation.js';
import { useAuth } from '../hooks/useAuth';

interface ProfileModalProps {
  printer: Printer;
  onClose: () => void;
  onProfileUpdate: (updatedPrinter: Printer) => void;
}

const ProfileModal: React.FC<ProfileModalProps> = ({ printer, onClose, onProfileUpdate }) => {
  const { setUser } = useAuth();
  const [formData, setFormData] = useState({
    fullName: printer.fullName,
    phoneNumber: printer.phoneNumber,
    businessAddress: printer.businessAddress,
    bankName: printer.bankName,
    accountNumber: printer.accountNumber,
    accountName: printer.accountName || '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: name === 'accountNumber' ? value.replace(/\D/g, '') : value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = validateProfile(formData);
    if (!parsed.ok) {
      setError(Object.values(parsed.errors)[0]);
      return;
    }
    setLoading(true);
    try {
      const updatedPrinter = await updatePrinter(printer, parsed.value);
      onProfileUpdate(updatedPrinter);
      setUser(updatedPrinter);
      toast.success('Profile saved.');
      onClose();
    } catch (err: any) {
      setError(err instanceof ApiError ? err.message : 'Failed to update profile. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const exportData = () => {
    const data = {
      exportedAt: new Date().toISOString(),
      profile: printer,
      note: 'Print jobs and customer files are deleted automatically 24 hours after upload, so they are not included.',
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `printa-data-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const handleDelete = async () => {
    if (confirmText !== 'DELETE') return;
    setDeleting(true);
    try {
      await deleteMyAccount();
      toast.success('Your account and all its data have been deleted.');
      setUser(null);
    } catch (err: any) {
      toast.error(err instanceof ApiError ? err.message : 'Could not delete your account. Please try again.');
      setDeleting(false);
    }
  };

  const bankOptions = formData.bankName && !NIGERIAN_BANKS.includes(formData.bankName)
    ? [formData.bankName, ...NIGERIAN_BANKS]
    : NIGERIAN_BANKS;

  const commonInputClass = "mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm text-gray-900 dark:text-slate-200 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm";

  return (
    <div className="fixed inset-0 bg-black/60 dark:bg-black/80 flex justify-center items-center z-50 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl relative max-w-md w-full max-h-[95vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="p-6 md:p-8 border-b border-gray-200 dark:border-slate-800">
          <h2 className="text-2xl font-semibold text-slate-800 dark:text-white flex items-center gap-2">
            Edit Profile
            {printer.status === 'verified' && (
              <span title="Verified Printer">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-blue-500" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
              </span>
            )}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Update your business and payment details.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 md:px-8 py-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Business Name</label>
              <input type="text" name="fullName" value={formData.fullName} onChange={handleChange} required className={commonInputClass} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Phone Number</label>
              <input type="tel" name="phoneNumber" value={formData.phoneNumber} onChange={handleChange} required className={commonInputClass} />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Email Address</label>
            <input type="email" value={printer.email} disabled className={`${commonInputClass} bg-slate-100 dark:bg-slate-800 cursor-not-allowed`} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Business Address</label>
            <input type="text" name="businessAddress" value={formData.businessAddress} onChange={handleChange} required className={commonInputClass} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Bank Name</label>
              <select name="bankName" value={formData.bankName} onChange={handleChange} required className={commonInputClass}>
                <option value="" disabled>Select a bank</option>
                {bankOptions.map(bank => <option key={bank} value={bank}>{bank}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Account Number</label>
              <input type="text" inputMode="numeric" pattern="\d{10}" maxLength={10} name="accountNumber" value={formData.accountNumber} onChange={handleChange} required className={commonInputClass} />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Account Name <span className="font-normal text-slate-400">(as your bank shows it)</span></label>
            <input type="text" name="accountName" value={formData.accountName} maxLength={LIMITS.ACCOUNT_NAME_MAX} onChange={handleChange} className={commonInputClass} />
          </div>
          {printer.printerCode && (
            <p className="text-xs text-slate-500 dark:text-slate-400">Your printer code: <span className="font-mono font-semibold">{printer.printerCode}</span></p>
          )}

          {error && <p className="text-sm text-red-600 dark:text-red-500">{error}</p>}

          <div className="flex justify-end gap-3 pt-4">
            <button type="button" onClick={onClose} disabled={loading} className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-md hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-500 disabled:opacity-50 dark:bg-slate-700 dark:text-slate-300 dark:border-slate-600 dark:hover:bg-slate-600">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="px-4 py-2.5 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-blue-400">
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>

        <div className="border-t border-gray-200 dark:border-slate-800 px-6 md:px-8 py-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">Your data</h3>
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-slate-600 dark:text-slate-400">Download a copy of your profile (JSON).</p>
            <button type="button" onClick={exportData} className="flex-shrink-0 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700">Export</button>
          </div>
          <details className="rounded-md border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3">
            <summary className="cursor-pointer text-sm font-medium text-red-700 dark:text-red-400">Delete my account</summary>
            <p className="mt-2 text-sm text-red-800 dark:text-red-300">This permanently deletes your account, profile, jobs, payment requests and every customer file. Your QR code and printer code will stop working. This cannot be undone.</p>
            <label htmlFor="confirm-delete" className="mt-3 block text-sm text-red-800 dark:text-red-300">Type <strong>DELETE</strong> to confirm</label>
            <div className="mt-1 flex gap-2">
              <input id="confirm-delete" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" className={`${commonInputClass} mt-0`} />
              <button type="button" onClick={handleDelete} disabled={confirmText !== 'DELETE' || deleting} className="flex-shrink-0 px-3 py-2 text-sm font-medium text-white bg-red-600 rounded-md hover:bg-red-700 disabled:bg-red-300">
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </details>
        </div>

        <button onClick={onClose} aria-label="Close modal" className="absolute top-2 right-2 p-1 text-gray-400 hover:text-gray-600 rounded-full bg-gray-100 hover:bg-gray-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-gray-400 dark:hover:text-white">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      </div>
    </div>
  );
};

export default ProfileModal;