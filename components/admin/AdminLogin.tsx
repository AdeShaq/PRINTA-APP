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
        <div className="min-h-screen bg-slate-900 flex flex-col justify-center items-center px-4">
            <div className="w-full max-w-md bg-slate-800 p-8 rounded-lg shadow-xl border border-slate-700">
                <div className="flex justify-center mb-8">
                    <LogoFull className="h-12 text-white" />
                </div>

                <h2 className="text-2xl font-semibold text-white text-center mb-6">Admin Portal Access</h2>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div>
                        <label htmlFor="name" className="block text-sm font-medium text-slate-300">
                            Name (staff) or email (master admin)
                        </label>
                        <div className="relative mt-1">
                            <input
                                id="name"
                                type={showName ? "text" : "password"} // User requested show/hide for name too? Or just standard Input? "show and hide feature should be added for both the username and password" - OK, unusual but I will do it.
                                required
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                className="block w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-md text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 pr-10"
                                placeholder="Your name or email" autoComplete="username"
                            />
                            <button
                                type="button"
                                onClick={() => setShowName(!showName)}
                                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-white"
                            >
                                {showName ? <EyeOffIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
                            </button>
                        </div>
                    </div>

                    <div>
                        <label htmlFor="code" className="block text-sm font-medium text-slate-300">
                            Access Code / Password
                        </label>
                        <div className="relative mt-1">
                            <input
                                id="code"
                                type={showCode ? "text" : "password"}
                                required
                                value={code}
                                onChange={(e) => setCode(e.target.value)}
                                className="block w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-md text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 pr-10"
                                placeholder="Access code or password" autoComplete="current-password"
                            />
                            <button
                                type="button"
                                onClick={() => setShowCode(!showCode)}
                                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-white"
                            >
                                {showCode ? <EyeOffIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
                            </button>
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={isSubmitting || loading}
                        className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {isSubmitting ? (
                            <>
                                <SpinnerIcon className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" />
                                Verifying...
                            </>
                        ) : (
                            'Grant Access'
                        )}
                    </button>
                </form>

                <div className="mt-6 text-center">
                    <p className="text-xs text-slate-500">
                        Restricted Access. All actions are logged.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default AdminLogin;
