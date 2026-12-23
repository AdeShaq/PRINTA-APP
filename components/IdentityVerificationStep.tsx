import React, { useState, useRef, useEffect } from 'react';
import QRCode from 'qrcode';
import { uploadFileToStorage, submitVerification, ApiError } from '../services/appwrite';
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
                    className={`${t.visible ? 'animate-enter' : 'animate-leave'} max-w-md w-full bg-surface dark:bg-slate-800 shadow-lg rounded-lg pointer-events-auto flex ring-1 ring-black ring-opacity-5`}
                >
                    <div className="flex-1 w-0 p-4">
                        <div className="flex items-start">
                            <div className="flex-shrink-0 pt-0.5">
                                <AlertTriangleIcon className="h-5 w-5 text-amber-500" />
                            </div>
                            <div className="ml-3 flex-1">
                                <p className="text-sm font-medium text-slate-900 dark:text-white">
                                    Save this pass
                                </p>
                                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                                    Take a screenshot now. If your browser data is cleared, the code is gone.
                                </p>
                            </div>
                        </div>
                    </div>
                    <div className="flex border-l border-gray-200 dark:border-slate-700">
                        <button
                            onClick={() => toast.dismiss(t.id)}
                            className="w-full rounded-none rounded-r-lg p-4 flex items-center justify-center text-sm font-medium text-blue-600 dark:text-blue-400 hover:bg-surface-hover dark:hover:bg-slate-700"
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
                    toast.success("Screenshot saved");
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

            // 2. The server checks the photo, attaches it to these jobs and generates the pickup code.
            let code: string;
            try {
                code = await submitVerification(jobIds, uploadedFileId!);
                setVerificationCode(code);
            } catch (dbError: any) {
                console.error("Could not save verification data.", dbError);
                throw new Error(dbError instanceof ApiError ? dbError.message : "Connection failed. Could not save verification code.");
            }

            // 3. Generate QR (the printer's scanner checks the code against the job)
            const verificationPayload = JSON.stringify({
                type: 'remote_verification',
                jobIds: jobIds,
                customerName: customerName,
                timestamp: Date.now(),
                code,
            });

            const qrUrl = await QRCode.toDataURL(verificationPayload, { width: 300 });
            setQrCodeUrl(qrUrl);
            setStep('generated');
            toast.success("Pickup pass ready");
            onComplete();

        } catch (error: any) {
            console.error("Verification generation failed:", error);
            toast.error(error.message || "Failed to generate pass. Please try again.");
            setStep('camera');
        }
    };

    const previewUrl = React.useMemo(() => (photoBlob ? URL.createObjectURL(photoBlob) : null), [photoBlob]);
    useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

    return (
        <div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Pickup pass</h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                {step === 'generated' ? 'Show this pass at the counter when you collect.' : 'Take a quick selfie so the printer can hand your prints to the right person.'}
            </p>

            {step === 'camera' && !photoBlob && (
                <div className="mt-4 flex flex-col items-center gap-4">
                    <div className="relative w-full max-w-xs aspect-[3/4] bg-slate-900 rounded-2xl overflow-hidden">
                        <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                        <div className="absolute inset-6 rounded-[40%] border border-white/40 pointer-events-none" aria-hidden="true" />
                        <span className="absolute bottom-3 inset-x-0 text-center text-xs text-white/70">Fit your face in the oval</span>
                    </div>
                    <button onClick={takePhoto} className="btn btn-primary btn-lg w-full max-w-xs">
                        <span className="w-4 h-4 rounded-full border-2 border-white" aria-hidden="true" />
                        Snap Photo
                    </button>
                    <canvas ref={canvasRef} className="hidden" />
                </div>
            )}

            {step === 'camera' && photoBlob && (
                <div className="mt-4 flex flex-col items-center gap-4">
                    <div className="w-full max-w-xs aspect-[3/4] bg-slate-900 rounded-2xl overflow-hidden">
                        {previewUrl && <img src={previewUrl} alt="Your selfie" className="w-full h-full object-cover" />}
                    </div>
                    <div className="flex gap-2 w-full max-w-xs">
                        <button onClick={retakePhoto} className="btn btn-secondary flex-1">Retake</button>
                        <button onClick={handleConfirmAndGenerate} className="btn btn-primary flex-1">Generate Pass</button>
                    </div>
                </div>
            )}

            {step === 'uploading' && (
                <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-600 dark:text-slate-300">
                    <SpinnerIcon className="w-4 h-4 text-blue-600" /> Making your pass
                </div>
            )}

            {step === 'generated' && (
                // A ticket: name and code on top, a perforated tear line, and the QR code on the stub.
                <div className="mt-5 mx-auto w-full max-w-[300px] animate-enter">
                    <div className="relative rounded-2xl bg-white text-slate-900 border border-border shadow-sm dark:border-slate-600">
                        <div className="p-5 pb-6">
                            <p className="text-xs text-slate-500">Pickup pass</p>
                            <p className="mt-0.5 text-base font-medium truncate">{customerName}</p>
                            {verificationCode && (
                                <>
                                    <p className="mt-4 text-xs text-slate-500">Code</p>
                                    <p className="text-3xl font-mono font-medium tracking-[0.2em]">{verificationCode}</p>
                                </>
                            )}
                        </div>
                        <div className="relative h-0" aria-hidden="true">
                            <span className="absolute -left-3 -top-3 w-6 h-6 rounded-full bg-surface dark:bg-slate-800 border border-slate-200 dark:border-slate-600 [clip-path:inset(0_0_0_50%)]" />
                            <span className="absolute -right-3 -top-3 w-6 h-6 rounded-full bg-surface dark:bg-slate-800 border border-slate-200 dark:border-slate-600 [clip-path:inset(0_50%_0_0)]" />
                            <span className="absolute left-4 right-4 top-0 border-t-2 border-dashed border-border" />
                        </div>
                        <div className="p-5 pt-6 flex justify-center">
                            <img src={qrCodeUrl} alt="Pickup pass QR code" className="w-48 h-48" />
                        </div>
                    </div>
                    <p className="mt-3 text-center text-xs text-slate-500 dark:text-slate-400">Screenshot this pass so you have it at pickup.</p>
                </div>
            )}
        </div>
    );
};

export default IdentityVerificationStep;
