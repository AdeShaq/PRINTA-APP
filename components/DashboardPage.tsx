
import React, { useState, useEffect } from 'react';
import Header from './Header';
import { useAuth } from '../hooks/useAuth';
import { mockFirestore } from '../services/firebase.mock';
import type { PrintJob, Printer } from '../types';
import { DownloadIcon, PrintIcon, TrashIcon, QrCodeIcon } from './icons';
import QRCodeModal from './QRCodeModal';

const DashboardPage: React.FC = () => {
    const { user } = useAuth();
    const [jobs, setJobs] = useState<PrintJob[]>([]);
    const [printer, setPrinter] = useState<Printer | null>(null);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);

    useEffect(() => {
        if (!user) return;
        
        let unsubscribeJobs: () => void;
        
        const fetchData = async () => {
            setLoading(true);
            const printerData = await mockFirestore.getPrinter(user.uid);
            setPrinter(printerData);

            unsubscribeJobs = mockFirestore.getJobs(user.uid, (newJobs) => {
                setJobs(newJobs);
            });
            setLoading(false);
        };

        fetchData();
        
        return () => {
            if (unsubscribeJobs) {
                unsubscribeJobs();
            }
        };
    }, [user]);

    const handleDelete = async (jobId: string) => {
        if (!user) return;
        // Optimistic UI update
        setJobs(prevJobs => prevJobs.filter(job => job.id !== jobId));
        try {
          await mockFirestore.deleteJob(user.uid, jobId);
        } catch (error) {
          // Revert if error
          // In a real app, you'd refetch or show a toast message
          console.error("Failed to delete job:", error);
        }
    };
    
    const handleDownload = (fileUrl: string, fileName: string) => {
        const link = document.createElement('a');
        link.href = fileUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
    
    const handlePrintFile = (fileUrl: string) => {
      // Best cross-browser support for printing files is to open them in a new tab
      const printWindow = window.open(fileUrl, '_blank');
      printWindow?.addEventListener('load', () => {
          printWindow.print();
      });
    }

    const JobCard: React.FC<{ job: PrintJob }> = ({ job }) => {
        const date = new Date(job.createdAt);
        return (
            <div className="bg-white p-4 rounded-lg shadow-md flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0">
                <div className="flex-grow">
                    <p className="font-semibold text-blue-800">{job.fileName}</p>
                    <p className="text-sm text-gray-600">From: <span className="font-medium">{job.customerName}</span></p>
                    <p className="text-xs text-gray-400">{date.toLocaleDateString()} at {date.toLocaleTimeString()}</p>
                </div>
                <div className="flex items-center space-x-2 justify-end">
                    <button onClick={() => handleDownload(job.fileUrl, job.fileName)} className="p-2 text-gray-600 hover:bg-blue-100 hover:text-blue-700 rounded-full transition-colors"><DownloadIcon className="w-5 h-5" /></button>
                    <button onClick={() => handlePrintFile(job.fileUrl)} className="p-2 text-gray-600 hover:bg-blue-100 hover:text-blue-700 rounded-full transition-colors"><PrintIcon className="w-5 h-5" /></button>
                    <button onClick={() => handleDelete(job.id)} className="p-2 text-red-500 hover:bg-red-100 rounded-full transition-colors"><TrashIcon className="w-5 h-5" /></button>
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-slate-100">
            <Header />
            <main className="max-w-4xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
                <div className="flex justify-between items-center mb-6">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
                        <p className="text-gray-600 mt-1">Manage all your customer tasks here.</p>
                    </div>
                    <button
                        onClick={() => setIsModalOpen(true)}
                        className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                    >
                        <QrCodeIcon className="w-5 h-5" />
                        My QR Code
                    </button>
                </div>

                {loading ? (
                    <p>Loading jobs...</p>
                ) : jobs.length > 0 ? (
                    <div className="space-y-4">
                        {jobs.map(job => <JobCard key={job.id} job={job} />)}
                    </div>
                ) : (
                    <div className="text-center py-16 bg-white rounded-lg shadow">
                        <h3 className="text-lg font-medium text-gray-900">No new jobs yet</h3>
                        <p className="mt-1 text-sm text-gray-500">New file requests will appear here in real-time.</p>
                    </div>
                )}
            </main>
            {isModalOpen && printer && <QRCodeModal printer={printer} onClose={() => setIsModalOpen(false)} />}
        </div>
    );
};

export default DashboardPage;
