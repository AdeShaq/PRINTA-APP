import React from 'react';
import { Link } from 'react-router-dom';
import LegalLayout from './LegalLayout';
import { LEGAL, legalValue as v } from '../services/legal';
import { RETENTION } from '../shared/validation.js';

// Have these terms reviewed by a Nigerian lawyer before launch.

const TermsPage: React.FC = () => (
    <LegalLayout title="Terms of Service">
        <p className="mt-6">
            These terms are an agreement between you and {v(LEGAL.legalEntityName)} ("we", "us"), the operator of {LEGAL.productName} (the "Service").
            By creating a printer account, or by sending files through a printer's {LEGAL.productName} page, you agree to these terms and to our{' '}
            <Link to="/privacy">Privacy Policy</Link>. If you do not agree, do not use the Service.
        </p>

        <h2>1. Definitions</h2>
        <ul>
            <li><strong>Printer:</strong> a business or person with a {LEGAL.productName} account who receives files to print.</li>
            <li><strong>Customer:</strong> anyone who sends files to a Printer through the Service.</li>
            <li><strong>Content:</strong> files, names, notes and any other material sent through the Service.</li>
        </ul>

        <h2>2. What the Service does, and what it does not</h2>
        <p>
            The Service lets Customers send files to a Printer and shows the Printer's payment details. Printing, pricing, quality, delivery and payment are
            arrangements between the Customer and the Printer. <strong>We are not a party to those arrangements</strong>, we do not receive or hold payments,
            and we cannot reverse transfers or give refunds. Disputes about a print job or payment must be settled between the Customer and the Printer.
        </p>

        <h2>3. Printer accounts</h2>
        <ul>
            <li>You must be at least 18 and able to enter a binding contract, and you must give accurate, current information.</li>
            <li>The bank account you list must belong to you or your business, and the account name you enter must match it exactly.</li>
            <li>Keep your password secret and tell us at once at {v(LEGAL.supportEmail)} if you think your account has been accessed without permission. You are responsible for activity on your account.</li>
            <li>We may mark accounts as verified, or suspend accounts that put customers at risk. You can appeal a suspension from your dashboard.</li>
        </ul>

        <h2>4. Printers' duties towards Customers' files</h2>
        <p>Customers' files can contain sensitive personal data. As a Printer you agree to:</p>
        <ul>
            <li>use Customers' files, identity photos and receipts only to complete, hand over and get paid for the job they asked for, and keep them confidential;</li>
            <li>not copy, share, sell or keep files for any other purpose, and delete any copies you download or print-spool once the job is done;</li>
            <li>keep the device you use for {LEGAL.productName} locked and up to date, and not let others use your account;</li>
            <li>comply with the Nigeria Data Protection Act 2023 for any copies of Customers' data you keep outside the Service;</li>
            <li>tell us promptly if you believe Customers' data was exposed through your account or device.</li>
        </ul>

        <h2>5. Customers</h2>
        <ul>
            <li>Only send files you have the right to print. You are responsible for your Content.</li>
            <li>Pay only the account shown on the Printer's page, and check that your bank shows the account name displayed there before you confirm.</li>
            <li>Files and identity photos are deleted automatically {RETENTION.JOB_HOURS} hours after upload, and receipt images after {RETENTION.RECEIPT_FILE_DAYS} days. Keep your own copies.</li>
            <li>For remote jobs, only take an identity photo of yourself, and share your pickup pass only with the Printer.</li>
        </ul>

        <h2>6. Acceptable use</h2>
        <p>You must not use the Service to:</p>
        <ul>
            <li>send or print anything illegal, including content that sexually exploits children, incites violence, or infringes someone's copyright or other rights;</li>
            <li>send malware or files designed to harm devices or systems;</li>
            <li>defraud anyone, including by listing bank details that are not yours or impersonating another business;</li>
            <li>harass anyone, or send files about a person without a lawful reason;</li>
            <li>probe, scan or test the security of the Service, bypass rate limits or access controls, or access data that is not yours;</li>
            <li>overload the Service, scrape it, or use automated means to send files.</li>
        </ul>
        <p>We may remove Content and suspend or close accounts that break these rules, and report illegal activity to the authorities.</p>

        <h2>7. Your Content and our rights</h2>
        <p>
            You keep ownership of your Content. You give us a limited, non-exclusive licence to store, process and transmit it only as needed to provide the
            Service and keep it secure, which ends when the Content is deleted. The Service, its software, design and the {LEGAL.productName} name and logo
            belong to us; you may not copy or reuse them except to display your own QR code poster.
        </p>

        <h2>8. Fees</h2>
        <p>If we introduce fees for printers, we will tell you at least 30 days before they apply, and you may close your account before then.</p>

        <h2>9. Availability and changes</h2>
        <p>
            We aim to keep the Service available but do not guarantee it will be uninterrupted or error-free. We may change, suspend or discontinue features.
            If we close the Service, we will give printers reasonable notice where we can.
        </p>

        <h2>10. Disclaimer</h2>
        <p>
            To the extent the law allows, the Service is provided "as is" and "as available", without warranties of any kind, whether express or implied,
            including fitness for a particular purpose. A "verified" badge means we reviewed the Printer's account; it is not a guarantee. We do not verify bank details, and we are not
            responsible for the quality of any printing or for any payment made to a Printer.
        </p>

        <h2>11. Limitation of liability</h2>
        <p>
            To the extent the law allows, we are not liable for indirect, incidental, special or consequential losses, or for loss of profits, revenue, data or
            goodwill. Our total liability for all claims relating to the Service is limited to the greater of the fees you paid us in the 12 months before the
            claim and ₦50,000. Nothing in these terms limits liability that cannot be limited under Nigerian law, including for fraud or for death or personal
            injury caused by negligence, or your rights under the Federal Competition and Consumer Protection Act 2018.
        </p>

        <h2>12. Indemnity</h2>
        <p>
            You agree to compensate us for claims, losses and reasonable costs arising from your breach of these terms, your Content, or your misuse of the
            Service, except to the extent caused by us.
        </p>

        <h2>13. Ending the agreement</h2>
        <p>
            Printers can delete their account at any time from <em>Edit profile → Delete my account</em>; this deletes their profile, jobs, payment
            requests and all Customers' files immediately. We may suspend or close an account that breaks these terms or puts others at risk. Sections 7 (our rights), 10, 11, 12 and 15
            survive termination.
        </p>

        <h2>14. Changes to these terms</h2>
        <p>
            We may update these terms. We will post the new version here with a new effective date and, for material changes, tell printers by email or in
            the app at least 14 days before they apply. Continuing to use the Service after that means you accept the new terms.
        </p>

        <h2>15. Governing law and disputes</h2>
        <p>
            These terms are governed by the laws of {LEGAL.governingLaw}. Before starting any proceedings, contact us so we can try to resolve the matter
            informally within 30 days. If that fails, the courts sitting in {v(LEGAL.disputeVenue)}, Nigeria, have jurisdiction, without affecting any right you
            have to bring a complaint to the Federal Competition and Consumer Protection Commission or the Nigeria Data Protection Commission.
        </p>

        <h2>16. General</h2>
        <p>
            If any part of these terms is found unenforceable, the rest stays in effect. Our failure to enforce a right is not a waiver. These terms and the
            Privacy Policy are the whole agreement between you and us about the Service. We are not liable for delays or failures caused by events beyond our
            reasonable control, such as power or network outages, or failures of banks or service providers.
        </p>

        <h2>17. Contact</h2>
        <p>{v(LEGAL.legalEntityName)}, {v(LEGAL.address)}. Email: {v(LEGAL.supportEmail)}.</p>
    </LegalLayout>
);

export default TermsPage;
