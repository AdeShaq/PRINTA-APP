import React from 'react';
import { Link } from 'react-router-dom';
import LegalLayout from './LegalLayout';
import { LEGAL, legalValue as v } from '../services/legal';
import { RETENTION, LIMITS } from '../shared/validation.js';

// Written for the Nigeria Data Protection Act 2023 (NDPA) and the GDPR-style
// principles it follows. Keep it in sync with what the code actually does:
// shared/validation.js (RETENTION), functions/cleanup, functions/submit-job.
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
            with <strong>customers</strong> who scan a printer's QR code to send them files to print. Customers do not create accounts.
        </p>

        <h2>1. Who is responsible for your data</h2>
        <ul>
            <li><strong>Printer accounts:</strong> we are the data controller for the information printers give us to run their account.</li>
            <li>
                <strong>Files customers send:</strong> the printer you send files to decides how they are used (to print your job); we host and deliver
                them on the printer's behalf and are responsible for keeping our platform secure and deleting files on schedule. Once a printer downloads
                or prints a file, the printer is responsible for that copy.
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
                    <td>Business name, email, phone number, business address</td><td>Printers</td>
                    <td>Create and run your account; show customers who and where you are; contact you about your account</td>
                    <td>Contract</td><td>Until you delete your account</td>
                </tr>
                <tr>
                    <td>Bank name, account number, account name, prices</td><td>Printers</td>
                    <td>Shown publicly on your upload page so customers can pay you</td>
                    <td>Contract</td><td>Until you change them or delete your account</td>
                </tr>
                <tr>
                    <td>Password</td><td>Printers</td><td>Sign-in. Stored only as a one-way hash by our authentication provider; we never see it</td>
                    <td>Contract</td><td>Until you delete your account</td>
                </tr>
                <tr>
                    <td>Date and version of the Terms and Privacy Policy you accepted</td><td>Printers</td><td>Record of your agreement</td>
                    <td>Legal obligation; legitimate interests</td><td>Until you delete your account</td>
                </tr>
                <tr>
                    <td>Files you send and their names</td><td>Customers</td>
                    <td>Deliver them to the printer you chose. Files may contain any information you put in them, including sensitive data such as ID documents</td>
                    <td>Contract (to provide the service you asked for); your consent where files contain sensitive data</td>
                    <td>{RETENTION.JOB_HOURS} hours after upload; up to {RETENTION.SAVED_JOB_DAYS} days if the printer keeps the job for a reprint. Uploads never sent are deleted after {RETENTION.ORPHAN_FILE_HOURS} hours</td>
                </tr>
                <tr>
                    <td>Your name, number of copies, colour choice, notes, job reference</td><td>Customers</td>
                    <td>Let the printer identify and complete your job and match your payment</td>
                    <td>Contract</td><td>Same as the files</td>
                </tr>
                <tr>
                    <td>Anonymous session identifier</td><td>Customers</td>
                    <td>Keep your uploads private to your browser and show you the status of your jobs</td>
                    <td>Contract; legitimate interests (security)</td><td>{RETENTION.SAVED_JOB_DAYS} days</td>
                </tr>
                <tr>
                    <td>A salted, one-way hash of your IP address</td><td>Customers</td>
                    <td>Limit how many files can be sent from one network to prevent abuse. We cannot turn the hash back into your IP address</td>
                    <td>Legitimate interests (security, preventing abuse)</td><td>Same as the job</td>
                </tr>
                <tr>
                    <td>IP address, browser and device information in security logs</td><td>Everyone</td>
                    <td>Protect accounts, investigate abuse, keep the service running</td>
                    <td>Legitimate interests (security)</td><td>As long as our hosting provider keeps its logs</td>
                </tr>
            </tbody>
        </table>
        <p>
            We do not sell personal data, use it for advertising, or build profiles of you. We do not use analytics or advertising trackers.
            We do not read customers' files except where we must to investigate a security incident or abuse report, or where the law requires it.
            We make no decisions about you based solely on automated processing.
        </p>

        <h2>3. Files and payments</h2>
        <ul>
            <li>Only the printer you choose can open your files. Each file is checked when it is sent: we accept only document and image types, up to {Math.round(LIMITS.MAX_FILE_BYTES / 1024 / 1024)} MB, and we verify the file's real type.</li>
            <li>Files are deleted automatically on the schedule above. A printer can also delete them sooner.</li>
            <li>{LEGAL.productName} does not handle payments. You pay the printer directly by bank transfer using the details on their page. Your bank, not {LEGAL.productName}, processes that payment.</li>
        </ul>

        <h2>4. Who we share data with</h2>
        <ul>
            <li><strong>The printer you send files to</strong> receives your files, name, job options and notes.</li>
            <li><strong>Customers</strong> see a printer's business name, address, bank name, account number, account name and prices.</li>
            <li>
                <strong>Appwrite</strong> (cloud backend: database, file storage, authentication, sign-in emails) processes all of the data above on our
                behalf under its data processing terms.
            </li>
            <li><strong>Our website host</strong> serves the app and may log IP addresses of visitors.</li>
            <li><strong>Authorities</strong>, where Nigerian law requires it, and professional advisers under a duty of confidentiality.</li>
        </ul>

        <h2>5. International transfers</h2>
        <p>
            Our data is stored in {LEGAL.hostingRegion}. Transfers outside Nigeria are made under NDPA sections 41–43, relying on the protection
            provided by EU data protection law in that region and on our provider's contractual safeguards.
        </p>

        <h2>6. How we protect data</h2>
        <ul>
            <li>All connections use HTTPS. Files are stored privately and encrypted at rest where our provider supports it.</li>
            <li>Every file and job is protected by per-record access rules: only the printer it is addressed to can open it.</li>
            <li>Profiles and jobs can only be created through server-side checks that validate every field and limit abuse.</li>
            <li>Passwords must be at least {LIMITS.PASSWORD_MIN} characters and are never stored in readable form.</li>
            <li>If a personal data breach is likely to put your rights at risk, we will notify the Nigeria Data Protection Commission within 72 hours of becoming aware of it and tell affected people without undue delay, as the NDPA requires.</li>
        </ul>

        <h2>7. Cookies and local storage</h2>
        <p>
            We use only what is strictly necessary for the service to work: a sign-in session (stored by our authentication provider as a cookie or in
            your browser's local storage) and a local setting that remembers you have seen the dashboard tour. We do not use advertising or analytics cookies, so no consent banner is needed.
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
            Customers: because your files are deleted within {RETENTION.JOB_HOURS} hours (at most {RETENTION.SAVED_JOB_DAYS} days), most requests are resolved by
            the schedule itself. To have a job deleted sooner, ask the printer or email us with your job reference.
        </p>
        <p>
            Email {v(LEGAL.privacyEmail)} to exercise any right. We will reply within 30 days. If you are not satisfied, you can complain to the
            Nigeria Data Protection Commission (<a href="https://ndpc.gov.ng" target="_blank" rel="noopener noreferrer">ndpc.gov.ng</a>).
        </p>

        <h2>9. Children</h2>
        <p>
            Printer accounts are for people aged 18 or over. The service is not directed at children. A person under 18 should only send files with the
            consent of a parent or guardian.
        </p>

        <h2>10. Changes</h2>
        <p>
            We will post any change here with a new effective date. If a change materially affects how we use printers' data, we will tell printers by email
            or in the app before it takes effect.
        </p>

        <h2>11. Contact</h2>
        <p>
            {v(LEGAL.legalEntityName)}, {v(LEGAL.address)}. Privacy: {v(LEGAL.privacyEmail)}. Support: {v(LEGAL.supportEmail)}.
            See also our <Link to="/terms">Terms of Service</Link>.
        </p>
    </LegalLayout>
);

export default PrivacyPage;
