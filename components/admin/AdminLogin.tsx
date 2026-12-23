import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdmin } from '../../contexts/AdminContext';
import { LogoFull } from '../Logo';
import { SpinnerIcon, EyeIcon, EyeOffIcon } from '../icons';
import { playNotificationSound } from '../../utils/sound';

const AdminLogin: React.FC = () => {
    const [name, setName] = useState('');
    const [code, setCode] = useState('');
    const [showName, setShowName] = useState(false);
    const [showCode, setShowCode] = useState(false);
    const { login, loading } = useAdmin();
    const navigate = useNavigate();
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        const success = await login(name, code);
        setIsSubmitting(false);
        if (success) {
            playNotificationSound('success');
            navigate('/admin/dashboard');
        } else {
            playNotificationSound('error');
        }
    };

    return (
        <div className="min-h-screen flex flex-col justify-center items-center px-4">
            <div className="w-full max-w-sm animate-enter">
                <LogoFull className="mb-8" />

                <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-slate-900 dark:text-white">Admin sign in</h1>
                <p className="mt-2 mb-6 text-sm text-slate-600 dark:text-slate-400">Staff use their name and access code. The master admin uses email and password.</p>

                <form onSubmit={handleSubmit} className="card p-6 space-y-5">
                    <div>
                        <label htmlFor="name" className="label">
                            Name or email
                        </label>
                        <div className="relative">
                            <input
                                id="name"
                                type={showName ? "text" : "password"}
                                required
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                className="field pr-10"
                                placeholder="Your name or email" autoComplete="username"
                            />
                            <button
                                type="button"
                                onClick={() => setShowName(!showName)}
                                className="absolute inset-y-0 right-0 w-10 grid place-items-center text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
                            >
                                {showName ? <EyeOffIcon className="h-[18px] w-[18px]" /> : <EyeIcon className="h-[18px] w-[18px]" />}
                            </button>
                        </div>
                    </div>

                    <div>
                        <label htmlFor="code" className="label">
                            Access code or password
                        </label>
                        <div className="relative">
                            <input
                                id="code"
                                type={showCode ? "text" : "password"}
                                required
                                value={code}
                                onChange={(e) => setCode(e.target.value)}
                                className="field pr-10"
                                placeholder="Access code or password" autoComplete="current-password"
                            />
                            <button
                                type="button"
                                onClick={() => setShowCode(!showCode)}
                                className="absolute inset-y-0 right-0 w-10 grid place-items-center text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
                            >
                                {showCode ? <EyeOffIcon className="h-[18px] w-[18px]" /> : <EyeIcon className="h-[18px] w-[18px]" />}
                            </button>
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={isSubmitting || loading}
                        className="btn btn-primary w-full"
                    >
                        {isSubmitting ? (
                            <>
                                <SpinnerIcon className="h-4 w-4" />
                                Signing in…
                            </>
                        ) : (
                            'Sign in'
                        )}
                    </button>
                </form>

                <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">Every admin action is recorded in the audit log.</p>
            </div>
        </div>
    );
};

export default AdminLogin;
