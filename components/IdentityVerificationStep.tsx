import React, { useState, useRef, useEffect } from 'react';
import QRCode from 'qrcode';
import { uploadFileToStorage, updateJobVerificationData } from '../services/appwrite';
import { SpinnerIcon, AlertTriangleIcon } from './icons';
import toast, { Toast } from 'react-hot-toast';

interface IdentityVerificationStepProps {
    jobIds: string[];
    customerName: string;
    onComplete: () => void;
}

const IdentityVerificationStep: React.FC<IdentityVerificationStepProps> = ({ jobIds, customerName, onComplete }) => {
    const [step, setStep] = useState<'camera' | 'uploading' | 'generated'>('camera');
    const [photoBlob, setPhotoBlob] = useState<Blob | null>(null);
    const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [stream, setStream] = useState<MediaStream | null>(null);
    const [verificationCode, setVerificationCode] = useState<string | null>(null);

    useEffect(() => {
        startCamera();
        return () => stopCamera();
    }, []);

    // Screenshot Reminder Toast
    useEffect(() => {
        if (step === 'generated') {
            const toastId = toast.custom((t: Toast) => (
                <div
                    className={`${t.visible ? 'animate-enter' : 'animate-leave'} max-w-md w-full bg-white dark:bg-slate-800 shadow-lg rounded-lg pointer-events-auto flex ring-1 ring-black ring-opacity-5`}
                >
                    <div className="flex-1 w-0 p-4">
                        <div className="flex items-start">
                            <div className="flex-shrink-0 pt-0.5">
                                <AlertTriangleIcon className="h-10 w-10 text-amber-500" />
                            </div>
                            <div className="ml-3 flex-1">
                                <p className="text-sm font-medium text-slate-900 dark:text-white">
                                    Save this Pass!
                                </p>
                                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                                    Screenshot this now. If your browser cache clears, you might lose this code.
                                </p>
                            </div>
                        </div>
                    </div>
                    <div className="flex border-l border-gray-200 dark:border-slate-700">
                        <button
                            onClick={() => toast.dismiss(t.id)}
                            className="w-full border border-transparent rounded-none rounded-r-lg p-4 flex items-center justify-center text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                            I've saved it
                        </button>
                    </div>
                </div>
            ), {
                duration: Infinity, // Persistent
                position: 'top-center',
            });

            const handleKeyDown = (e: KeyboardEvent) => {
                if (e.key === 'PrintScreen') {
                    toast.dismiss(toastId);
                    toast.success("Screenshot detected! Pass saved.");
                }
            };

            window.addEventListener('keyup', handleKeyDown);

            return () => {
                toast.dismiss(toastId);
                window.removeEventListener('keyup', handleKeyDown);
            };
        }
    }, [step]);

    const startCamera = async () => {
        try {
            const mediaStream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'user' },
                audio: false
            });
            setStream(mediaStream);
            if (videoRef.current) {
                videoRef.current.srcObject = mediaStream;
            }
        } catch (err) {
            console.error("Error accessing camera:", err);
            toast.error("Could not access camera. Please allow camera permissions.");
        }
    };

    const stopCamera = () => {
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
            setStream(null);
        }
    };

    const takePhoto = () => {
        if (videoRef.current && canvasRef.current) {
            const video = videoRef.current;
            const canvas = canvasRef.current;
            const context = canvas.getContext('2d');

            if (context) {
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
                context.drawImage(video, 0, 0, canvas.width, canvas.height);

                canvas.toBlob((blob) => {
                    if (blob) {
                        setPhotoBlob(blob);
                        stopCamera();
                    }
                }, 'image/jpeg', 0.8);
            }
        }
    };

    const retakePhoto = () => {
        setPhotoBlob(null);
        startCamera();
    };

    const handleConfirmAndGenerate = async () => {
        if (!photoBlob) return;

        setStep('uploading');
        let uploadedFileId: string | null = null;

        try {
            // 1. Upload Photo
            try {
                const file = new File([photoBlob], `verification_${jobIds[0] || 'unknown'}_${Date.now()}.jpg`, { type: 'image/jpeg' });
                const uploadResponse = await uploadFileToStorage(file);
                uploadedFileId = uploadResponse.$id;
            } catch (uploadError) {
                console.error("Photo upload failed:", uploadError);
                throw new Error("Could not upload photo. Please check your connection.");
            }

            // 2. Update Jobs (Best Effort)
            try {
                if (uploadedFileId) {
                    // Generate a 6-character alphanumeric code
                    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
                    await Promise.all(jobIds.map(id => updateJobVerificationData(id, uploadedFileId!, code)));

                    // Only show the code if the DB update succeeded
                    setVerificationCode(code);
                }
            } catch (dbError: any) {
                console.error("Critical: Could not update job documents with verification data.", dbError);
                // Extract specific error if available (e.g., AppwriteException)
                const errorMsg = dbError?.message || "Connection failed. Could not save verification code.";
                throw new Error(errorMsg);
            }

            // 3. Generate QR
            const verificationPayload = JSON.stringify({
                type: 'remote_verification',
                jobIds: jobIds,
                customerName: customerName,
                timestamp: Date.now(),
                photoId: uploadedFileId // Fallback if DB update failed
            });

            const qrUrl = await QRCode.toDataURL(verificationPayload, { width: 300 });
            setQrCodeUrl(qrUrl);
            setStep('generated');
            toast.success("Identity Pass Generated!");
            onComplete();

        } catch (error: any) {
            console.error("Verification generation failed:", error);
            toast.error(error.message || "Failed to generate pass. Please try again.");
            setStep('camera');
        }
    };

    return (
        <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700 animate-in fade-in zoom-in duration-300">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                Identity Verification Pass
            </h3>

            {step === 'camera' && !photoBlob && (
                <div className="flex flex-col items-center space-y-4">
                    <div className="relative w-full max-w-sm aspect-[3/4] bg-black rounded-lg overflow-hidden shadow-inner">
                        <video
                            ref={videoRef}
                            autoPlay
                            playsInline
                            muted
                            className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none border-2 border-white/30 rounded-lg m-4">
                            <span className="text-white/50 text-sm font-medium bg-black/20 px-3 py-1 rounded-full backdrop-blur-sm">Align face here</span>
                        </div>
                    </div>
                    <p className="text-sm text-slate-500 dark:text-slate-400 text-center">
                        Please take a clear photo of yourself to verify this remote job.
                    </p>
                    <button
                        onClick={takePhoto}
                        className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg shadow-md transition-colors flex items-center justify-center gap-2"
                    >
                        <div className="w-5 h-5 border-2 border-white rounded-full"></div>
                        Snap Photo
                    </button>
                    <canvas ref={canvasRef} className="hidden" />
                </div>
            )}

            {step === 'camera' && photoBlob && (
                <div className="flex flex-col items-center space-y-4">
                    <div className="relative w-full max-w-sm aspect-[3/4] bg-black rounded-lg overflow-hidden shadow-inner">
                        <img
                            src={URL.createObjectURL(photoBlob)}
                            alt="Verification Preview"
                            className="w-full h-full object-cover"
                        />
                    </div>
                    <div className="flex gap-3 w-full">
                        <button
                            onClick={retakePhoto}
                            className="flex-1 py-2.5 text-slate-600 dark:text-slate-300 font-medium hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                        >
                            Retake
                        </button>
                        <button
                            onClick={handleConfirmAndGenerate}
                            className="flex-1 py-2.5 bg-green-600 hover:bg-green-700 text-white font-medium rounded-lg shadow-md transition-colors"
                        >
                            Generate Pass
                        </button>
                    </div>
                </div>
            )}

            {step === 'uploading' && (
                <div className="flex flex-col items-center justify-center py-12 space-y-4">
                    <SpinnerIcon className="w-10 h-10 text-blue-600 animate-spin" />
                    <p className="text-slate-600 dark:text-slate-300 font-medium">Securing your identity...</p>
                </div>
            )}

            {step === 'generated' && (
                <div className="flex flex-col items-center space-y-6 pt-2">
                    <div className="bg-white p-4 rounded-xl shadow-lg border border-slate-100">
                        <img src={qrCodeUrl} alt="Identity QR Code" className="w-64 h-64" />
                    </div>
                    <div className="text-center space-y-2">
                        {verificationCode && (
                            <div className="bg-slate-100 dark:bg-slate-700 rounded-lg p-3 mb-2 border border-slate-200 dark:border-slate-600">
                                <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Verification Code</p>
                                <p className="text-3xl font-mono font-bold text-slate-900 dark:text-white tracking-[0.2em]">{verificationCode}</p>
                            </div>
                        )}
                        <p className="text-emerald-600 dark:text-emerald-400 font-bold text-lg">Verification Ready</p>
                        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                            Show this QR code to the printer when you pick up your job.
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
};

export default IdentityVerificationStep;
