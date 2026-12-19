import { describe, it, expect } from 'vitest';
import {
  validateProfile, validateSubmission, validateAmount, validateAccessCodeInput, validateBroadcast, validateAppeal, normalizeNigerianPhone, detectFileKind, contentMatchesExtension,
  sanitizeFileName, checkFileBeforeUpload, checkPassword, makeReference, cleanText, LIMITS,
} from '../shared/validation.js';

const goodProfile = {
  fullName: 'Ada Prints', phoneNumber: '0803 123 4567', businessAddress: '12 Allen Avenue, Ikeja',
  bankName: 'GTBank', accountNumber: '0123456789', accountName: 'ADA PRINTS LTD',
};

describe('validateProfile', () => {
  it('accepts a valid profile and normalises it', () => {
    const r = validateProfile({ ...goodProfile, extra: 'dropped', status: 'verified', printerCode: 'X' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.phoneNumber).toBe('+2348031234567');
    // Fields only the server or admins control are never taken from input.
    expect('extra' in r.value).toBe(false);
    expect('status' in r.value).toBe(false);
    expect('printerCode' in r.value).toBe(false);
  });

  it('accepts bank names used by existing profiles', () => {
    for (const bankName of ['OPay', 'First Bank', 'Fidelity Bank', 'ALAT', 'Moniepoint', 'VFDBank']) {
      expect(validateProfile({ ...goodProfile, bankName }).ok).toBe(true);
    }
  });

  it('rejects banks outside the allowlist and bad account numbers', () => {
    const r = validateProfile({ ...goodProfile, bankName: 'Totally Real Bank', accountNumber: '12345' });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors.bankName).toBeTruthy();
    expect(r.errors.accountNumber).toBeTruthy();
  });

  it('treats the account name as optional for existing printers', () => {
    expect(validateProfile({ ...goodProfile, accountName: '' }).ok).toBe(true);
    expect(validateProfile({ ...goodProfile, accountName: 'x'.repeat(LIMITS.ACCOUNT_NAME_MAX + 1) }).ok).toBe(false);
  });
});

describe('normalizeNigerianPhone', () => {
  it.each([
    ['08031234567', '+2348031234567'],
    ['+234 803 123 4567', '+2348031234567'],
    ['2348031234567', '+2348031234567'],
    ['8031234567', '+2348031234567'],
  ])('%s -> %s', (input, out) => expect(normalizeNigerianPhone(input)).toBe(out));

  it.each(['123', '+44 7700 900123', '00000000000', 'abc'])('rejects %s', (input) => {
    expect(normalizeNigerianPhone(input)).toBeNull();
  });
});

describe('validateSubmission', () => {
  const good = { printerId: 'abc123', customerName: 'Chidi', jobType: 'On-Site', fileIds: ['f1'] };

  it('accepts a valid on-site submission and drops remote-only fields', () => {
    const r = validateSubmission({ ...good, jobDescription: 'x', pickupTime: '2027-01-01T10:00', customerContact: '0803' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.jobDescription).toBeNull();
    expect(r.value.customerContact).toBeNull();
  });
  it('validates remote details', () => {
    const r = validateSubmission({ ...good, jobType: 'Remote', jobDescription: 'Bind it', pickupTime: '2027-01-01T10:00', customerContact: '0803 123 4567' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.customerContact).toBe('+2348031234567');
    expect(validateSubmission({ ...good, jobType: 'Remote', pickupTime: 'not a date' }).ok).toBe(false);
    expect(validateSubmission({ ...good, jobType: 'Remote', customerContact: '12' }).ok).toBe(false);
  });
  it('rejects unknown job types', () => expect(validateSubmission({ ...good, jobType: 'Teleport' }).ok).toBe(false));
  it('caps files per submission', () => {
    const fileIds = Array.from({ length: LIMITS.MAX_FILES_PER_SUBMISSION + 1 }, (_, i) => `f${i}`);
    expect(validateSubmission({ ...good, fileIds }).ok).toBe(false);
  });
  it('rejects duplicate and malformed file IDs', () => {
    expect(validateSubmission({ ...good, fileIds: ['a', 'a'] }).ok).toBe(false);
    expect(validateSubmission({ ...good, fileIds: ['../etc/passwd'] }).ok).toBe(false);
  });
  it('rejects malformed printer IDs', () => {
    expect(validateSubmission({ ...good, printerId: 'a/b' }).ok).toBe(false);
  });
});

describe('admin and payment inputs', () => {
  it('validateAmount accepts sensible naira amounts only', () => {
    expect(validateAmount('1,500')).toBe(1500);
    expect(validateAmount(0)).toBeNull();
    expect(validateAmount(-5)).toBeNull();
    expect(validateAmount('abc')).toBeNull();
  });
  it('access codes cannot grant master or unknown permissions', () => {
    expect(validateAccessCodeInput({ assigneeName: 'Tolu', role: 'master', permissions: [] }).ok).toBe(false);
    expect(validateAccessCodeInput({ assigneeName: 'Tolu', role: 'viewer', permissions: ['root'] }).ok).toBe(false);
    expect(validateAccessCodeInput({ assigneeName: 'Tolu', role: 'viewer', permissions: ['dashboard', 'logs'] }).ok).toBe(true);
  });
  it('broadcasts and appeals are bounded', () => {
    expect(validateBroadcast({ message: 'Hi', type: 'info' }).ok).toBe(true);
    expect(validateBroadcast({ message: 'Hi', type: 'shout' }).ok).toBe(false);
    expect(validateAppeal('too short')).toBeNull();
    expect(validateAppeal('Please review my account, it was a mistake.')).toBeTruthy();
  });
});

describe('file checks', () => {
  const bytes = (...b) => new Uint8Array([...b, ...new Array(16).fill(0x20)]);

  it('detects real file types from magic bytes', () => {
    expect(detectFileKind(bytes(0x25, 0x50, 0x44, 0x46))).toBe('pdf');
    expect(detectFileKind(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe('png');
    expect(detectFileKind(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe('jpeg');
    expect(detectFileKind(bytes(0x50, 0x4b, 0x03, 0x04))).toBe('zip');
    expect(detectFileKind(new TextEncoder().encode('hello world, plain text'))).toBe('text');
  });

  it('refuses a disguised file (HTML renamed to .pdf, executable renamed to .docx)', () => {
    const html = new TextEncoder().encode('<html><script>alert(1)</script></html>');
    expect(contentMatchesExtension('invoice.pdf', detectFileKind(html))).toBe(false);
    const exe = bytes(0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00);
    expect(contentMatchesExtension('cv.docx', detectFileKind(exe))).toBe(false);
  });

  it('only allows the listed extensions and sizes', () => {
    expect(checkFileBeforeUpload({ name: 'a.svg', size: 10 })).toMatch(/not a supported/);
    expect(checkFileBeforeUpload({ name: 'a.html', size: 10 })).toMatch(/not a supported/);
    expect(checkFileBeforeUpload({ name: 'a.pdf', size: LIMITS.MAX_FILE_BYTES + 1 })).toMatch(/larger/);
    expect(checkFileBeforeUpload({ name: 'a.pdf', size: 0 })).toMatch(/empty/);
    expect(checkFileBeforeUpload({ name: 'A.PDF', size: 100 })).toBeNull();
  });

  it('sanitises file names', () => {
    expect(sanitizeFileName('../../etc/passwd.pdf')).toBe('passwd.pdf');
    expect(sanitizeFileName('C:\\Users\\x\\cv.docx')).toBe('cv.docx');
    expect(sanitizeFileName('evil\u202Efdp.exe')).toBe('evilfdp.exe');
    expect(sanitizeFileName(`${'a'.repeat(300)}.pdf`).length).toBeLessThanOrEqual(121);
  });
});

describe('misc', () => {
  it('checkPassword enforces length and avoids personal data', () => {
    expect(checkPassword('short')).toBeTruthy();
    expect(checkPassword('kx9!mpq2')).toBeNull(); // 8 characters is the minimum
    expect(checkPassword('adaprints-secret', { email: 'adaprints@example.com' })).toBeTruthy();
    expect(checkPassword('password1234')).toBeTruthy();
    expect(checkPassword('correct horse battery')).toBeNull();
  });

  it('makeReference uses an unambiguous alphabet', () => {
    const ref = makeReference(new Uint8Array([0, 1, 2, 3, 4, 5]));
    expect(ref).toMatch(/^PR-[2-9A-HJKMNP-Z]{6}$/);
  });

  it('cleanText strips control and bidi characters', () => {
    expect(cleanText('  Ada\u0000 \u202E Okoro  ')).toBe('Ada Okoro');
    expect(cleanText('line1\r\n\r\n\r\n\r\nline2', { multiline: true })).toBe('line1\n\nline2');
  });
});
