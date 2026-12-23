import React from 'react';

interface State { hasError: boolean }

/** Shows a friendly screen instead of a blank page if rendering throws. Details stay in the console. */
export default class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
    state: State = { hasError: false };

    static getDerivedStateFromError(): State {
        return { hasError: true };
    }

    componentDidCatch(error: unknown) {
        console.error('Unhandled UI error', error);
    }

    render() {
        if (!this.state.hasError) return this.props.children;
        return (
            <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
                <div className="max-w-md bg-surface p-8 rounded-xl shadow text-center">
                    <h1 className="text-xl font-semibold text-slate-800">Something went wrong</h1>
                    <p className="mt-2 text-sm text-slate-600">Please reload the page. If this keeps happening, contact support.</p>
                    <button onClick={() => window.location.reload()} className="mt-6 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700">Reload</button>
                </div>
            </div>
        );
    }
}
