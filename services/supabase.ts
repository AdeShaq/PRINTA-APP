// Fix: Switched from a namespace import (`import * as ...`) to a named import for `createClient`.
// The previous code incorrectly tried to access `createClient` via `.default`, which is not present
// in the ES module provided by `@supabase/supabase-js`.
import { createClient } from '@supabase/supabase-js';
import type { Printer, PrintJob } from '../types';

// TODO: Replace with your project's URL and anon key
const supabaseUrl = 'https://ctctybzffscckisoychi.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN0Y3R5YnpmZnNjY2tpc295Y2hpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTY5OTk2OTcsImV4cCI6MjA3MjU3NTY5N30.uW5hBkhSpeG84rvv1wwdv1IKCChq-lG6K150neA-uSA';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// --- DATABASE & STORAGE FUNCTIONS ---

export const getPrinter = async (uid: string): Promise<Printer | null> => {
    const { data, error } = await supabase
        .from('printers')
        .select('*')
        .eq('uid', uid)
        .single();

    if (error) {
        console.error("Error fetching printer:", error.message);
        return null;
    }
    return data as Printer;
};

export const updatePrinter = async (uid: string, data: Partial<Omit<Printer, 'uid' | 'email'>>): Promise<void> => {
    const { error } = await supabase
        .from('printers')
        .update(data)
        .eq('uid', uid);

    if (error) throw new Error(error.message);
};

export const getJobsSubscription = (printerId: string, callback: (jobs: PrintJob[]) => void): (() => void) => {
    const channel = supabase
        .channel(`public:jobs:printerId=eq.${printerId}`)
        .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'jobs', filter: `printerId=eq.${printerId}` },
            async () => {
                // When a change occurs, refetch all jobs for simplicity
                const { data: jobs, error } = await supabase
                    .from('jobs')
                    .select('*')
                    .eq('printerId', printerId)
                    .order('created_at', { ascending: false });

                if (error) {
                    console.error("Error fetching jobs after subscription update:", error);
                } else {
                    callback(jobs as PrintJob[]);
                }
            }
        )
        .subscribe();
    
    // Initial fetch
    (async () => {
        const { data: jobs, error } = await supabase
            .from('jobs')
            .select('*')
            .eq('printerId', printerId)
            .order('created_at', { ascending: false });

        if (error) {
            console.error("Error fetching initial jobs:", error);
        } else {
            callback(jobs as PrintJob[]);
        }
    })();


    return () => {
        supabase.removeChannel(channel);
    };
};

export const deleteJob = async (job: PrintJob): Promise<void> => {
    // 1. Delete the file from Storage
    const { error: storageError } = await supabase.storage
        .from('uploads')
        .remove([job.storagePath]);

    if (storageError) console.error("Error deleting from storage (it might have already been deleted):", storageError.message);

    // 2. Delete the job from the database
    const { error: dbError } = await supabase
        .from('jobs')
        .delete()
        .eq('id', job.id);

    if (dbError) throw new Error(dbError.message);
};

export const deleteMultipleJobs = async (jobs: PrintJob[]): Promise<void> => {
    if (jobs.length === 0) return;

    // 1. Delete files from Storage
    const filePaths = jobs.map(j => j.storagePath);
    const { error: storageError } = await supabase.storage
        .from('uploads')
        .remove(filePaths);

    if (storageError) console.error("Error bulk deleting from storage:", storageError.message);

    // 2. Delete jobs from the database
    const jobIds = jobs.map(j => j.id);
    const { error: dbError } = await supabase
        .from('jobs')
        .delete()
        .in('id', jobIds);

    if (dbError) throw new Error(dbError.message);
};

export const createJob = async (printerId: string, customerName: string, file: File): Promise<void> => {
    if (!printerId) throw new Error("Printer ID is missing.");
    if (!file) throw new Error("File is missing.");

    // 1. Upload file to Supabase Storage
    const storagePath = `${printerId}/${Date.now()}-${file.name}`;
    const { error: uploadError } = await supabase.storage
        .from('uploads')
        .upload(storagePath, file);

    if (uploadError) {
        // Intercept the generic "Failed to fetch" which is often a CORS or Storage Policy issue.
        if (uploadError.message === 'Failed to fetch') {
             throw new Error('Storage Error: Upload failed. This is likely a server configuration (CORS) or storage access policy issue.');
        }
        throw new Error(`Storage Error: ${uploadError.message}`);
    }

    // 2. Get public URL for the uploaded file
    const { data: urlData } = supabase.storage
        .from('uploads')
        .getPublicUrl(storagePath);

    if (!urlData) throw new Error("Could not get public URL for the file.");

    // 3. Create job document in the database
    const newJob = {
        printerId: printerId,
        customerName,
        fileName: file.name,
        fileUrl: urlData.publicUrl,
        storagePath: storagePath,
    };
    
    const { error: insertError } = await supabase.from('jobs').insert(newJob);

    if (insertError) {
       // Check for RLS violation and provide a more specific error
        if (insertError.message.includes('violates row-level security policy')) {
            throw new Error('Storage Error: new row violates row-level security policy');
        }
        throw new Error(`Database Error: ${insertError.message}`);
    }
};