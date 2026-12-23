import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogoNavbar } from './Logo';
import Footer from './Footer';
import PillNav from './PillNav';
import BrandBand from './BrandBand';
import BlurText from './bits/BlurText';
import CodeSlots, { type CodeSlotsStatus } from './bits/CodeSlots';
import { getPrinterByCode } from '../services/appwrite';
import { ArrowRightIcon } from './icons';
import QueuePreview from './QueuePreview';

const CODE_LENGTH = 6;

const CodeEntryPage: React.FC = () => {
    const [code, setCode] = useState('');
    const [status, setStatus] = useState<CodeSlotsStatus>('idle');
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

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
        <div className="min-h-screen flex flex-col bg-ink">
            <BrandBand as="div" className="flex-grow flex flex-col" fade="bottom" intensity={0.45}>
                <header className="flex items-center justify-between h-16 px-4 sm:px-8">
                    <Link to="/" aria-label="PRINTA home"><LogoNavbar onInk /></Link>
                    <Link to="/auth" className="btn btn-sm btn-on-ink">For print shops <ArrowRightIcon className="w-3.5 h-3.5" /></Link>
                </header>

                <main className="flex-grow w-full max-w-6xl mx-auto px-4 sm:px-8 py-10 lg:py-0 grid lg:grid-cols-2 gap-12 items-center">
                    <div className="max-w-lg">
                        <p className="inline-flex items-center gap-2 h-7 px-3 rounded-full border border-ink-line bg-white/5 text-xs text-slate-300">
                            <span className="dot bg-blue-400" /> Made for Nigerian print shops
                        </p>
                        <h1 className="mt-5 text-[40px] sm:text-[56px] leading-[1.05] font-semibold tracking-tight text-white">
                            <BlurText text="Send your files to the print shop" animateBy="words" delay={60} direction="bottom" className="flex flex-wrap" />
                        </h1>
                        <p className="mt-5 text-lg text-slate-300 max-w-md">
                            Enter the code on the shop's PRINTA sign. Your files go straight to their printer, and you pay them by transfer.
                        </p>

                        <form className="mt-8" onSubmit={(e) => { e.preventDefault(); lookUp(code); }}>
                            <label className="block text-sm text-slate-400 mb-3">Printer code</label>
                            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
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
                                    slotSize={50}
                                    gap={6}
                                    radius={12}
                                    accentColor="#60a5fa"
                                    inkColor="#f8fafc"
                                    slotColor="#111a33"
                                    digitColor="#f8fafc"
                                    dangerColor="#f87171"
                                    className="font-mono"
                                />
                                <button type="submit" disabled={loading || code.length !== CODE_LENGTH} className="btn btn-primary btn-lg h-[60px] px-6 rounded-2xl">
                                    {loading ? 'Looking up…' : <>Find printer <ArrowRightIcon className="w-4 h-4" /></>}
                                </button>
                            </div>
                            <p role="alert" aria-live="polite" className="mt-3 min-h-[20px] text-sm text-red-300">{error}</p>
                        </form>
                    </div>

                    <div className="hidden lg:block py-16">
                        <QueuePreview />
                    </div>
                </main>

                <PillNav onInk />
            </BrandBand>
            <Footer onInk />
        </div>
    );
};

export default CodeEntryPage;
