import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogoNavbar } from './Logo';
import Footer from './Footer';
import PillNav from './PillNav';
import ThemeToggleButton from './ThemeToggleButton';
import CodeSlots, { type CodeSlotsStatus } from './bits/CodeSlots';
import { getPrinterByCode } from '../services/appwrite';
import { useTheme } from '../hooks/useTheme';

const CODE_LENGTH = 6;

const CodeEntryPage: React.FC = () => {
    const [code, setCode] = useState('');
    const [status, setStatus] = useState<CodeSlotsStatus>('idle');
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const { theme } = useTheme();
    const dark = theme === 'dark';

    const lookUp = async (value: string) => {
        if (loading) return;
        setError(null);
        if (value.length !== CODE_LENGTH) {
            setError(`Enter all ${CODE_LENGTH} characters of the code.`);
            return;
        }
        setLoading(true);
        try {
            const printer = await getPrinterByCode(`PRNTA-${value}`);
            if (printer) {
                setStatus('success');
                navigate(`/p/${printer.uid}`);
            } else {
                setStatus('error');
                setError('No printer has that code. Check the sign at the shop and try again.');
            }
        } catch (err) {
            console.error(err);
            setStatus('error');
            setError('Could not look up the code. Check your connection and try again.');
        } finally {
            setLoading(false);
        }
    };

    const onChange = (value: string) => {
        setCode(value);
        if (status === 'error') setStatus('idle');
        if (error) setError(null);
    };

    return (
        <div className="min-h-screen flex flex-col">
            <header className="flex items-center justify-between h-16 px-4 sm:px-8">
                <Link to="/" aria-label="PRINTA home"><LogoNavbar /></Link>
                <div className="flex items-center gap-1">
                    <Link to="/auth" className="btn btn-ghost btn-sm">For print shops</Link>
                    <ThemeToggleButton />
                </div>
            </header>

            <main className="flex-grow flex flex-col items-center justify-center px-4 pb-8">
                <div className="w-full max-w-md text-center animate-enter">
                    <h1 className="text-[32px] sm:text-[40px] leading-tight font-semibold tracking-tight text-slate-900 dark:text-white">
                        Send your files to the print shop
                    </h1>
                    <p className="mt-3 text-base text-slate-600 dark:text-slate-400">
                        Enter the code on the shop's PRINTA sign, or scan its QR code.
                    </p>

                    <form
                        className="mt-8 flex flex-col items-center gap-4"
                        onSubmit={(e) => { e.preventDefault(); lookUp(code); }}
                    >
                        <CodeSlots
                            length={CODE_LENGTH}
                            value={code}
                            onChange={onChange}
                            onComplete={lookUp}
                            status={status}
                            disabled={loading}
                            autoFocus
                            caret
                            ariaLabel="Printer code"
                            slotSize={48}
                            gap={6}
                            radius={10}
                            accentColor="#2563eb"
                            inkColor={dark ? '#f8fafc' : '#0f172a'}
                            slotColor={dark ? '#1e293b' : '#ffffff'}
                            digitColor={dark ? '#f8fafc' : '#0f172a'}
                            dangerColor="#dc2626"
                            className="font-mono"
                        />
                        <button type="submit" disabled={loading || code.length !== CODE_LENGTH} className="btn btn-primary btn-lg w-full max-w-[332px]">
                            {loading ? 'Looking up…' : 'Find printer'}
                        </button>
                        <p role="alert" aria-live="polite" className="min-h-[20px] text-sm text-red-600 dark:text-red-400">{error}</p>
                    </form>
                </div>
            </main>

            <PillNav />
            <Footer />
        </div>
    );
};

export default CodeEntryPage;
