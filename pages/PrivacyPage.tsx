import React from 'react';
import { Link } from 'react-router-dom';
import LegalLayout from './LegalLayout';
import { LEGAL, legalValue as v } from '../services/legal';
import { RETENTION, LIMITS } from '../shared/validation.js';

// Written for the Nigeria Data Protection Act 2023 (NDPA) and the GDPR-style
// principles it follows. Keep it in sync with what the code actually does:
// shared/validation.js (RETENTION), functions/cleanup, functions/customer-api.
// Have it reviewed by a Nigerian lawyer before launch.

const PrivacyPage: React.FC = () => (
    <LegalLayout title="Privacy Policy">
        <p className="mt-6">
            This policy explains what personal data {LEGAL.productName} collects, why, how long we keep it, who we share it
            with and the rights you have. {LEGAL.productName} is operated by {v(LEGAL.legalEntityName)}
            {LEGAL.registrationNumber.startsWith('[[') ? '' : ` (${LEGAL.registrationNumber})`}, {v(LEGAL.address)} ("we", "us").
        </p>
        <p>
            {LEGAL.productName} connects <strong>printers</strong> (print shops and business centres with a {LEGAL.productName} account)
            with <strong>customers</strong>, who scan a printer's QR code or enter its printer code to send files to print, pay, and
            collect their prints. Customers do not create accounts.
        </p>

        <h2>1. Who is responsible for your data</h2>
        <ul>
            <li><strong>Printer accounts:</strong> we are the data controller for the information printers give us to run their account.</li>
            <li>
                <strong>Files, photos and receipts customers send:</strong> the printer you send them to decides how they are used (to print
                your job, confirm your payment and hand your prints to the right person). We host and deliver them on the printer's behalf,
                keep the platform secure and delete them on schedule. Once a printer downloads or prints a file, the printer is responsible
                for that copy.
            </li>
        </ul>
        <p>Privacy contact: {v(LEGAL.privacyEmail)}. Data Protection Officer: {v(LEGAL.dpoContact)}.</p>

        <h2>2. What we collect and why</h2>
        <table>
            <thead>
                <tr><th>Data</th><th>From</th><th>Purpose</th><th>Lawful basis (NDPA s.25)</th><th>Kept for</th></tr>
            </thead>
            <tbody>
                <tr>
                    <td>Business name, email, phone number, business address, printer code</td><td>Printers</td>
                    <td>Create and run the account; contact the printer about it</td><td>Contract</td><td>Until the account is deleted</td>
                </tr>
                <tr>
                    <td>Business name, address, phone, bank, account number and name</td><td>Printers</td>
                    <td>Shown publicly on the printer's upload page so customers can find, call and pay the shop</td><td>Contract</td>
                    <td>Until changed or the account is deleted</td>
                </tr>
                <tr>
                    <td>Password</td><td>Printers</td><td>Sign-in. Stored only as a one-way hash by our authentication provider</td>
                    <td>Contract</td><td>Until the account is deleted</td>
                </tr>
                <tr>
                    <td>Account status (pending, verified, suspended) and appeals</td><td>Printers, our staff</td>
                    <td>Keep the platform safe; review suspensions</td><td>Legitimate interests</td>
                    <td>Until the account is deleted; appeals as audit records ({RETENTION.ADMIN_LOG_DAYS} days)</td>
                </tr>
                <tr>
                    <td>Files you send and their names</td><td>Customers</td>
                    <td>Deliver them to the printer you chose. Files may contain any information you put in them, including sensitive data</td>
                    <td>Contract; your consent where files contain sensitive data</td>
                    <td>{RETENTION.JOB_HOURS} hours after upload. Uploads never sent are deleted after {RETENTION.ORPHAN_FILE_HOURS} hours</td>
                </tr>
                <tr>
                    <td>Your name; for remote jobs a description, pickup time and phone number</td><td>Customers</td>
                    <td>Let the printer complete and hand over your job and contact you about it</td><td>Contract</td><td>{RETENTION.JOB_HOURS} hours</td>
                </tr>
                <tr>
                    <td>Identity photo (selfie) and pickup code, for remote jobs</td><td>Customers</td>
                    <td>Let the printer hand your prints only to you</td><td>Your consent (you take the photo); contract</td>
                    <td>Deleted with the job, {RETENTION.JOB_HOURS} hours after upload</td>
                </tr>
                <tr>
                    <td>Payment requests (amount, status) and receipt images</td><td>Printers, customers</td>
                    <td>Request and confirm payment for a job</td><td>Contract</td>
                    <td>Receipt images {RETENTION.RECEIPT_FILE_DAYS} days after upload; payment records {RETENTION.RECEIPT_RECORD_DAYS} days</td>
                </tr>
                <tr>
                    <td>Anonymous session identifier</td><td>Customers</td>
                    <td>Keep your uploads private to your browser, show your payment requests and job status</td>
                    <td>Contract; legitimate interests (security)</td><td>Removed after {RETENTION.ANONYMOUS_IDLE_DAYS} days without use</td>
                </tr>
                <tr>
                    <td>A salted, one-way hash of your IP address</td><td>Customers, admin sign-in attempts</td>
                    <td>Limit how many files can be sent, and admin sign-in attempts made, from one network. We cannot turn the hash back into your IP address</td>
                    <td>Legitimate interests (security, preventing abuse)</td><td>Same as the job, or the audit record</td>
                </tr>
                <tr>
                    <td>IP address, browser and device information in security logs</td><td>Everyone</td>
                    <td>Protect accounts, investigate abuse, keep the service running</td><td>Legitimate interests (security)</td>
                    <td>As long as our hosting provider keeps its logs</td>
                </tr>
            </tbody>
        </table>
        <p>
            We do not sell personal data, use it for advertising, or build profiles of you. We do not use analytics or advertising trackers.
            Our staff do not open customers' files, photos or receipts, except where we must to investigate a security incident or abuse
            report, or where the law requires it. Staff actions in the admin portal are recorded in an audit log. We make no decisions about
            you based solely on automated processing.
        </p>

        <h2>3. Files, photos and payments</h2>
        <ul>
            <li>Only the printer you choose can open your files, identity photo and receipts. Every upload is checked: we accept only document and image types up to {Math.round(LIMITS.MAX_FILE_BYTES / 1024 / 1024)} MB, and we verify each file's real type.</li>
            <li>Everything is deleted automatically on the schedule above. A printer can delete your job sooner.</li>
            <li>{LEGAL.productName} does not handle money. You pay the printer directly by bank transfer. Your bank, not {LEGAL.productName}, processes that payment.</li>
        </ul>

        <h2>4. Who we share data with</h2>
        <ul>
            <li><strong>The printer you send files to</strong> receives your files, name, job details, identity photo and receipts.</li>
            <li><strong>Customers</strong> see a printer's business name, address, phone number, bank, account number and account name.</li>
            <li><strong>Appwrite</strong> (cloud backend: database, file storage, authentication, sign-in emails) processes all of the data above on our behalf under its data processing terms.</li>
            <li><strong>Vercel</strong> hosts the website and may log visitors' IP addresses.</li>
            <li><strong>Authorities</strong>, where Nigerian law requires it, and professional advisers under a duty of confidentiality.</li>
        </ul>

        <h2>5. International transfers</h2>
        <p>
            Our data is stored in {LEGAL.hostingRegion}. Transfers outside Nigeria are made under NDPA sections 41–43, relying on the protection
            provided by EU data protection law in that region and on our providers' contractual safeguards.
        </p>

        <h2>6. How we protect data</h2>
        <ul>
            <li>All connections use HTTPS. Files are stored privately and encrypted at rest, and scanned for malware where our provider supports it.</li>
            <li>Every file, job and payment request is protected by per-record access rules: only the people it concerns can open it.</li>
            <li>Profiles, jobs and payment requests are created only through server-side checks that validate every field and limit abuse.</li>
            <li>Admin access is checked on the server for every action; staff access codes are stored only in hashed form.</li>
            <li>If a personal data breach is likely to put your rights at risk, we will notify the Nigeria Data Protection Commission within 72 hours of becoming aware of it and tell affected people without undue delay, as the NDPA requires.</li>
        </ul>

        <h2>7. Cookies and local storage</h2>
        <p>
            We use only what is strictly necessary: a sign-in session (stored by our authentication provider as a cookie or in your browser's
            local storage), and local settings such as your theme, read notifications, and the list of printers you scanned and files you sent
            (kept only in your browser). We do not use advertising or analytics cookies, so no consent banner is needed.
        </p>

        <h2>8. Your rights</h2>
        <p>Under the NDPA you can ask us to:</p>
        <ul>
            <li>tell you what data we hold about you and give you a copy (access);</li>
            <li>correct inaccurate data (rectification). Printers can edit their profile at any time;</li>
            <li>delete your data (erasure). Printers can delete their account and all its data from <em>Edit profile → Delete my account</em>;</li>
            <li>give you your data in a machine-readable format (portability). Printers can use <em>Edit profile → Export</em>;</li>
            <li>restrict or object to processing based on legitimate interests;</li>
            <li>withdraw consent at any time, without affecting processing that already happened.</li>
        </ul>
        <p>
            Customers: because files and photos are deleted within {RETENTION.JOB_HOURS} hours, most requests are resolved by the schedule itself.
            To have something deleted sooner, ask the printer or email us.
        </p>
        <p>
            Email {v(LEGAL.privacyEmail)} to exercise any right. We will reply within 30 days. If you are not satisfied, you can complain to the
            Nigeria Data Protection Commission (<a href="https://ndpc.gov.ng" target="_blank" rel="noopener noreferrer">ndpc.gov.ng</a>).
        </p>

        <h2>9. Children</h2>
        <p>
            Printer accounts are for people aged 18 or over. The service is not directed at children. A person under 18 should only send files,
            or take an identity photo, with the consent of a parent or guardian.
        </p>

        <h2>10. Changes</h2>
        <p>
            We will post any change here with a new effective date. If a change materially affects how we use printers' data, we will tell
            printers in the app before it takes effect.
        </p>

        <h2>11. Contact</h2>
        <p>
            {v(LEGAL.legalEntityName)}, {v(LEGAL.address)}. Privacy: {v(LEGAL.privacyEmail)}. Support: {v(LEGAL.supportEmail)}.
            See also our <Link to="/terms">Terms of Service</Link>.
        </p>
    </LegalLayout>
);

export default PrivacyPage;
