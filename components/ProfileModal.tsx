import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import type { Printer, PrintJob } from '../types';
import { saveProfile, deleteMyAccount, ApiError, type ProfileInput } from '../services/appwrite';
import { validateProfile } from '../shared/validation.js';
import ProfileFields, { inputClass } from './ProfileFields';
import { useAuth } from '../hooks/useAuth';
import { saveBlob } from '../services/files';

interface ProfileModalProps {
  printer: Printer | null;
  email: string;
  /** 'setup' cannot be dismissed: used when the profile is missing or must be re-saved. */
  mode: 'edit' | 'setup';
  jobs: PrintJob[];
  onClose: () => void;
  onProfileUpdate: (updated: Printer) => void;
}

function toInput(p: Printer | null): ProfileInput {
  return {
    fullName: p?.fullName ?? '',
    phoneNumber: p?.phoneNumber ?? '',
    businessAddress: p?.businessAddress ?? '',
    bankName: p?.bankName ?? '',
    accountNumber: p?.accountNumber ?? '',
    accountName: p?.accountName ?? '',
    priceBw: p?.priceBw ?? null,
    priceColor: p?.priceColor ?? null,
    acceptingJobs: p?.acceptingJobs ?? true,
  };
}

const ProfileModal: React.FC<ProfileModalProps> = ({ printer, email, mode, jobs, onClose, onProfileUpdate }) => {
  const { forgetUser } = useAuth();
  const [form, setForm] = useState<ProfileInput>(() => toInput(printer));
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const dismissable = mode === 'edit';

  useEffect(() => {
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && dismissable) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [dismissable, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = validateProfile(form);
    if (!parsed.ok) {
      setFieldErrors(parsed.errors);
      setError('Please fix the highlighted fields.');
      return;
    }
    if (mode === 'setup' && !acceptTerms) {
      setFieldErrors({ acceptTerms: 'Required' });
      setError('Please accept the Terms of Service and Privacy Policy.');
      return;
    }
    setFieldErrors({});
    setLoading(true);
    try {
      const saved = await saveProfile(parsed.value, mode === 'setup' && acceptTerms);
      onProfileUpdate(saved);
      toast.success('Profile saved.');
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fields) setFieldErrors(err.fields);
        setError(err.message);
      } else {
        setError('Could not save your profile. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const exportData = () => {
    const data = {
      exportedAt: new Date().toISOString(),
      account: { email },
      profile: printer,
      jobs: jobs.map(({ fileId: _fileId, ...rest }) => rest),
      note: 'Uploaded files are not included; download them from the dashboard. Jobs are deleted automatically after 24 hours (7 days if saved).',
    };
    saveBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `printa-data-${new Date().toISOString().slice(0, 10)}.json`);
  };

  const handleDelete = async () => {
    if (confirmText !== 'DELETE') return;
    setDeleting(true);
    try {
      await deleteMyAccount();
      toast.success('Your account and all its data have been deleted.');
      forgetUser();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not delete your account. Please try again.');
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex justify-center items-start sm:items-center z-50 p-4 overflow-y-auto" onClick={dismissable ? onClose : undefined}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-title"
        className="bg-white rounded-xl shadow-2xl relative max-w-lg w-full my-8 focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 md:p-8 pb-4">
          <h2 id="profile-title" className="text-2xl font-bold text-slate-800">{mode === 'setup' ? 'Finish setting up your profile' : 'Edit profile'}</h2>
          <p className="mt-1 text-sm text-slate-500">
            {mode === 'setup'
              ? 'We need these details before customers can send you files. Please check them and save.'
              : 'Update your business and payment details.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 md:px-8 pb-6" noValidate>
          <ProfileFields value={form} onChange={setForm} errors={fieldErrors} disabled={loading} idPrefix="profile" />
          <div>
            <label className="block text-sm font-medium text-gray-700" htmlFor="profile-email">Email address</label>
            <input id="profile-email" type="email" value={email} disabled className={`${inputClass} cursor-not-allowed`} />
          </div>
          <label className="flex items-center gap-3 text-sm text-slate-700">
            <input type="checkbox" checked={form.acceptingJobs} onChange={(e) => setForm({ ...form, acceptingJobs: e.target.checked })} className="h-4 w-4 rounded border-gray-300 text-blue-600" />
            Accept new jobs from customers
          </label>
          {mode === 'setup' && (
            <label className="flex items-start gap-3 text-sm text-slate-700">
              <input type="checkbox" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600" />
              <span>I agree to the <Link to="/terms" target="_blank" className="text-blue-600 underline">Terms of Service</Link> and have read the <Link to="/privacy" target="_blank" className="text-blue-600 underline">Privacy Policy</Link>.</span>
            </label>
          )}

          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

          <div className="flex justify-end gap-3 pt-2">
            {dismissable && (
              <button type="button" onClick={onClose} disabled={loading} className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-md hover:bg-slate-200 disabled:opacity-50">Cancel</button>
            )}
            <button type="submit" disabled={loading} className="px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-blue-400">
              {loading ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>

        {mode === 'edit' && (
          <div className="border-t border-slate-200 px-6 md:px-8 py-6 space-y-4">
            <h3 className="text-sm font-semibold text-slate-800">Your data</h3>
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm text-slate-600">Download a copy of your profile and job history (JSON).</p>
              <button type="button" onClick={exportData} className="flex-shrink-0 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50">Export</button>
            </div>
            <details className="rounded-md border border-red-200 bg-red-50 p-3">
              <summary className="cursor-pointer text-sm font-medium text-red-700">Delete my account</summary>
              <p className="mt-2 text-sm text-red-800">This permanently deletes your account, profile, every job and every customer file. Your QR code will stop working. This cannot be undone.</p>
              <label htmlFor="confirm-delete" className="mt-3 block text-sm text-red-800">Type <strong>DELETE</strong> to confirm</label>
              <div className="mt-1 flex gap-2">
                <input id="confirm-delete" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} className={`${inputClass} mt-0`} autoComplete="off" />
                <button type="button" onClick={handleDelete} disabled={confirmText !== 'DELETE' || deleting} className="flex-shrink-0 px-3 py-2 text-sm font-medium text-white bg-red-600 rounded-md hover:bg-red-700 disabled:bg-red-300">
                  {deleting ? 'Deleting…' : 'Delete'}
                </button>
              </div>
            </details>
          </div>
        )}

        {dismissable && (
          <button onClick={onClose} className="absolute top-2 right-2 p-1 text-gray-400 hover:text-gray-600 rounded-full bg-gray-100 hover:bg-gray-200" aria-label="Close">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        )}
      </div>
    </div>
  );
};

export default ProfileModal;
