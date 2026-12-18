import React from 'react';
import { NIGERIAN_BANKS, LIMITS } from '../shared/validation.js';
import type { ProfileInput } from '../services/appwrite';

export const inputClass =
  'mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm disabled:bg-slate-100';

export const emptyProfile: ProfileInput = {
  fullName: '', phoneNumber: '', businessAddress: '', bankName: '', accountNumber: '', accountName: '',
  priceBw: null, priceColor: null, acceptingJobs: true,
};

interface FieldProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactElement<{ id?: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }>;
}

export const Field: React.FC<FieldProps> = ({ id, label, error, hint, children }) => {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700">{label}</label>
      {typeof children.type === 'string' && ['input', 'select', 'textarea'].includes(children.type)
        ? React.cloneElement(children, { id, 'aria-invalid': Boolean(error) || undefined, 'aria-describedby': describedBy })
        : children}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs text-red-600">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1 text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
};

interface ProfileFieldsProps {
  value: ProfileInput;
  onChange: (next: ProfileInput) => void;
  errors?: Record<string, string>;
  disabled?: boolean;
  idPrefix?: string;
  /** Show the optional pricing fields (hidden at sign-up to keep it short). */
  showPricing?: boolean;
}

/** Business, contact and payment fields shared by sign-up and the profile editor. */
const ProfileFields: React.FC<ProfileFieldsProps> = ({ value, onChange, errors = {}, disabled, idPrefix = 'p', showPricing = true }) => {
  const set = <K extends keyof ProfileInput>(key: K, v: ProfileInput[K]) => onChange({ ...value, [key]: v });
  const priceValue = (n: number | null) => (n === null || n === undefined ? '' : String(n));
  const toPrice = (s: string) => (s.trim() === '' ? null : Number(s.replace(/[^\d]/g, '')));
  const bankOptions = value.bankName && !NIGERIAN_BANKS.includes(value.bankName)
    ? [value.bankName, ...NIGERIAN_BANKS] // keep a legacy free-text value visible until changed
    : NIGERIAN_BANKS;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field id={`${idPrefix}-fullName`} label="Business name" error={errors.fullName}>
          <input type="text" value={value.fullName} onChange={(e) => set('fullName', e.target.value)} required maxLength={LIMITS.BUSINESS_NAME_MAX} autoComplete="organization" disabled={disabled} className={inputClass} />
        </Field>
        <Field id={`${idPrefix}-phone`} label="Phone number" error={errors.phoneNumber}>
          <input type="tel" value={value.phoneNumber} onChange={(e) => set('phoneNumber', e.target.value)} required inputMode="tel" autoComplete="tel" placeholder="0803 123 4567" disabled={disabled} className={inputClass} />
        </Field>
      </div>
      <Field id={`${idPrefix}-address`} label="Business address" error={errors.businessAddress} hint="Shown to customers so they can find you.">
        <input type="text" value={value.businessAddress} onChange={(e) => set('businessAddress', e.target.value)} required maxLength={LIMITS.ADDRESS_MAX} autoComplete="street-address" disabled={disabled} className={inputClass} />
      </Field>

      <fieldset className="rounded-lg border border-slate-200 p-4 space-y-4">
        <legend className="px-1 text-sm font-semibold text-slate-700">Payment details (shown to customers)</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field id={`${idPrefix}-bank`} label="Bank" error={errors.bankName}>
            <select value={value.bankName} onChange={(e) => set('bankName', e.target.value)} required disabled={disabled} className={inputClass}>
              <option value="">Choose your bank…</option>
              {bankOptions.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </Field>
          <Field id={`${idPrefix}-acct`} label="Account number" error={errors.accountNumber}>
            <input type="text" inputMode="numeric" pattern="\d{10}" maxLength={10} value={value.accountNumber} onChange={(e) => set('accountNumber', e.target.value.replace(/\D/g, ''))} required disabled={disabled} className={`${inputClass} font-mono tracking-wider`} />
          </Field>
        </div>
        <Field id={`${idPrefix}-acctName`} label="Account name" error={errors.accountName} hint="Exactly as your bank shows it. Customers check this name before paying.">
          <input type="text" value={value.accountName} onChange={(e) => set('accountName', e.target.value)} required maxLength={LIMITS.ACCOUNT_NAME_MAX} disabled={disabled} className={inputClass} />
        </Field>
      </fieldset>

      {showPricing && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field id={`${idPrefix}-priceBw`} label="Price per page, black & white (₦)" error={errors.priceBw} hint="Optional">
            <input type="text" inputMode="numeric" value={priceValue(value.priceBw)} onChange={(e) => set('priceBw', toPrice(e.target.value))} disabled={disabled} className={inputClass} />
          </Field>
          <Field id={`${idPrefix}-priceColor`} label="Price per page, colour (₦)" error={errors.priceColor} hint="Optional">
            <input type="text" inputMode="numeric" value={priceValue(value.priceColor)} onChange={(e) => set('priceColor', toPrice(e.target.value))} disabled={disabled} className={inputClass} />
          </Field>
        </div>
      )}
    </div>
  );
};

export default ProfileFields;
