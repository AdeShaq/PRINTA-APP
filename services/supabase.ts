// Fix: Switched from a namespace import (`import * as ...`) to a named import for `createClient`.
// The previous code incorrectly tried to access `createClient` via `.default`, which is not present
// in the ES module provided by `@supabase/supabase-js`.
import { createClient } from '@supabase/supabase-js';
import type { Printer, PrintJob } from '../types';

// TODO: Replace with your project's URL and anon key
const supabaseUrl = 'https://ctctybzffscckisoychi.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN0Y3R5YnpmZnNjY2tpc295Y2hpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTY5OTk2OTcsImV4cCI6MjA3MjU3NTY5N30.uW5hBkhSpeG84rvv1wwdv1IKCChq-lG6K150neA-uSA';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

/*
 * =====================================================================================
 * IMPORTANT: Supabase Realtime Function Setup
 * =====================================================================================
 * For real-time job updates to work correctly, you MUST create a PostgreSQL function
 * in your Supabase database. This is because Supabase only broadcasts Realtime messages
 * for data changes made by a role that also has SELECT permissions. Since customers
 * are unauthenticated (anon role) and should NOT have SELECT access, we use a secure
 * function to handle the insert.
 *
 * Please run the following SQL in your Supabase Project's SQL Editor:
 * (Database -> SQL Editor -> "+ New query")
 *
 * --- COPY AND PASTE THE SQL BELOW ---
 *
 * CREATE OR REPLACE FUNCTION create_print_job(
 *   p_printer_id UUID,
 *   p_customer_name TEXT,
 *   p_file_name TEXT,
 *   p_file_url TEXT,
 *   p_storage_path TEXT
 * )
 * RETURNS VOID
 * LANGUAGE plpgsql
 * SECURITY DEFINER
 * AS $$
 * BEGIN
 *   -- This function runs with the permissions of the user who defined it (the admin),
 *   -- allowing it to bypass RLS for the insert action securely.
 *   -- Column names here (e.g., "printerId") must match your actual table columns.
 *   INSERT INTO public.jobs ("printerId", "customerName", "fileName", "fileUrl", "storagePath")
 *   VALUES (p_printer_id, p_customer_name, p_file_name, p_file_url, p_storage_path);
 * END;
 * $$;
 *
 * -- After creating the function, you must grant permission for unauthenticated
 * -- users to call it.
 *
 * GRANT EXECUTE ON FUNCTION public.create_print_job(UUID, TEXT, TEXT, TEXT, TEXT) TO anon;
 *
 * =====================================================================================
*/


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

export const updateJobStatus = async (jobId: number, status: 'pending' | 'completed'): Promise<void> => {
    const { error } = await supabase
        .from('jobs')
        .update({ status })
        .eq('id', jobId);

    if (error) throw new Error(error.message);
};

export const updateMultipleJobsStatuses = async (jobIds: number[], status: 'pending' | 'completed'): Promise<void> => {
    if (jobIds.length === 0) return;
    const { error } = await supabase
        .from('jobs')
        .update({ status })
        .in('id', jobIds);

    if (error) throw new Error(error.message);
};

export const getJobsSubscription = (
    printerId: string, 
    onInitialLoad: (jobs: PrintJob[]) => void,
    onNewJob: (job: PrintJob) => void,
    onUpdateJob: (job: PrintJob) => void,
    onDeleteJob: (jobId: number) => void,
    onError: (error: Error) => void
): (() => void) => {
    const channel = supabase
        .channel('public:jobs') // Use conventional channel naming
        .on<PrintJob>(
            'postgres_changes',
            // Listen to all events on the 'jobs' table, but only for the specific printer.
            // The filter is crucial for security and performance.
            { event: '*', schema: 'public', table: 'jobs', filter: `printerId=eq.${printerId}` },
            (payload) => {
                // Handle different event types from the single listener
                switch (payload.eventType) {
                    case 'INSERT':
                        onNewJob(payload.new as PrintJob);
                        break;
                    case 'UPDATE':
                        onUpdateJob(payload.new as PrintJob);
                        break;
                    case 'DELETE':
                        const oldJob = payload.old as Partial<PrintJob>; // old data might be partial
                        if (oldJob?.id) {
                            onDeleteJob(oldJob.id);
                        }
                        break;
                    // Note: We are not handling UPDATE for this app, but this structure supports it.
                    default:
                        // Do nothing for other event types
                        break;
                }
            }
        )
        .subscribe((status, err) => {
            if (status === 'CHANNEL_ERROR') {
                console.error('Supabase subscription error:', err);
                onError(new Error('A real-time connection to the database could not be established. Please refresh the page.'));
            }
        });
    
    // Initial fetch
    (async () => {
        const { data: jobs, error } = await supabase
            .from('jobs')
            .select('*')
            .eq('printerId', printerId)
            .order('created_at', { ascending: false });

        if (error) {
            console.error("Error fetching initial jobs:", error);
            onError(new Error(`Failed to load jobs. The database returned an error: ${error.message}`));
        } else if (jobs) {
            onInitialLoad(jobs as PrintJob[]);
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

    // 3. Create job by calling the secure PostgreSQL function
    // This method ensures Realtime events are broadcast correctly without compromising security.
    const { error: rpcError } = await supabase.rpc('create_print_job', {
        p_printer_id: printerId,
        p_customer_name: customerName,
        p_file_name: file.name,
        p_file_url: urlData.publicUrl,
        p_storage_path: storagePath,
    });
    
    if (rpcError) {
        // If the RPC call fails, it could be because the function doesn't exist or permissions are wrong.
        console.error("RPC Error:", rpcError);
        throw new Error(`Database Error: Could not create the print job. Please ensure the 'create_print_job' function is set up correctly in your Supabase project.`);
    }
};
