import React, { useEffect, useState } from 'react';
import { fetchFileBlob } from '../services/appwrite';

/** Load a private storage file into a same-origin object URL (files have no public links). */
export function usePrivateFileUrl(fileId?: string | null) {
    const [url, setUrl] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!fileId) {
            setUrl(null);
            return;
        }
        let objectUrl: string | null = null;
        let cancelled = false;
        setError(null);
        fetchFileBlob(fileId)
            .then((blob) => {
                if (cancelled) return;
                objectUrl = URL.createObjectURL(blob);
                setUrl(objectUrl);
            })
            .catch((err) => !cancelled && setError(err?.message || 'Could not load the file.'));
        return () => {
            cancelled = true;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [fileId]);

    return { url, error };
}

const PrivateImage: React.FC<{ fileId?: string | null; alt: string; className?: string }> = ({ fileId, alt, className }) => {
    const { url, error } = usePrivateFileUrl(fileId);
    if (!fileId) return null;
    if (error) return <p className="text-sm text-red-600">{error}</p>;
    if (!url) return <div className={`${className ?? ''} animate-pulse bg-slate-200 dark:bg-slate-700`} aria-label="Loading image" />;
    return <img src={url} alt={alt} className={className} />;
};

export default PrivateImage;
