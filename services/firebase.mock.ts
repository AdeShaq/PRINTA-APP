
import type { Printer, PrintJob, User } from '../types';

// --- MOCK DATABASE ---
const MOCK_DB = {
  printers: new Map<string, Printer>(),
  jobs: new Map<string, PrintJob[]>(),
};

// Pre-populate with a waitlist user for demonstration
const waitlistPrinter: Printer = {
  uid: 'waitlist-user-123',
  fullName: 'Ada Lovelace',
  email: 'waitlist@printa.com',
  phoneNumber: '08012345678',
  businessAddress: '123 Innovation Drive, Lagos',
  bankName: 'GTBank',
  accountNumber: '0123456789'
};
MOCK_DB.printers.set(waitlistPrinter.uid, waitlistPrinter);

const initialJobs: PrintJob[] = [
    { id: 'job-1', customerName: 'Charles Babbage', fileName: 'analytical_engine.pdf', fileUrl: '#', createdAt: Date.now() - 3600000, printerId: 'waitlist-user-123' },
    { id: 'job-2', customerName: 'Grace Hopper', fileName: 'compiler_notes.docx', fileUrl: '#', createdAt: Date.now(), printerId: 'waitlist-user-123' },
];
MOCK_DB.jobs.set(waitlistPrinter.uid, initialJobs);

// --- MOCK AUTH ---
let currentUser: User | null = null;
let authStateListener: ((user: User | null) => void) | null = null;

const notifyListener = () => {
    if (authStateListener) {
        authStateListener(currentUser);
    }
}

export const mockFirebaseAuth = {
  signInWithEmail: async (email: string, _pass: string): Promise<User> => {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        const existingPrinter = Array.from(MOCK_DB.printers.values()).find(p => p.email === email);
        if (existingPrinter) {
          currentUser = { uid: existingPrinter.uid, email: existingPrinter.email };
          notifyListener();
          resolve(currentUser);
        } else {
          reject(new Error('Authentication failed. User not found.'));
        }
      }, 500);
    });
  },
  
  signUpWithEmail: async (printerData: Omit<Printer, 'uid'>): Promise<User> => {
    return new Promise((resolve, reject) => {
        setTimeout(() => {
            const existing = Array.from(MOCK_DB.printers.values()).find(p => p.email === printerData.email);
            if (existing) {
                reject(new Error("Email already in use."));
                return;
            }
            const uid = `user-${Date.now()}`;
            const newPrinter: Printer = { ...printerData, uid };
            MOCK_DB.printers.set(uid, newPrinter);
            currentUser = { uid, email: newPrinter.email };
            MOCK_DB.jobs.set(uid, []);
            notifyListener();
            resolve(currentUser);
        }, 500);
    });
  },

  signOut: async (): Promise<void> => {
    return new Promise(resolve => {
        setTimeout(() => {
            currentUser = null;
            notifyListener();
            resolve();
        }, 200);
    });
  },

  onAuthStateChanged: (callback: (user: User | null) => void) => {
    authStateListener = callback;
    // Immediately invoke with current state
    setTimeout(() => notifyListener(), 0);
    // Return an unsubscribe function
    return () => {
      authStateListener = null;
    };
  }
};


// --- MOCK FIRESTORE & STORAGE ---

export const mockFirestore = {
  getPrinter: async (uid: string): Promise<Printer | null> => {
    return new Promise(resolve => {
        setTimeout(() => resolve(MOCK_DB.printers.get(uid) || null), 300);
    });
  },

  getJobs: (printerId: string, callback: (jobs: PrintJob[]) => void): (() => void) => {
    // Simulate real-time subscription
    const interval = setInterval(() => {
        const jobs = (MOCK_DB.jobs.get(printerId) || []).filter(job => {
            // Auto-delete after 24 hours
            const isOld = (Date.now() - job.createdAt) > 24 * 60 * 60 * 1000;
            return !isOld;
        });
        MOCK_DB.jobs.set(printerId, jobs); // update the DB
        callback(jobs.sort((a, b) => b.createdAt - a.createdAt));
    }, 1000);
    
    // initial call
    const jobs = MOCK_DB.jobs.get(printerId) || [];
    callback(jobs.sort((a, b) => b.createdAt - a.createdAt));

    return () => clearInterval(interval); // Unsubscribe function
  },

  deleteJob: async (printerId: string, jobId: string): Promise<void> => {
    return new Promise(resolve => {
        setTimeout(() => {
            let jobs = MOCK_DB.jobs.get(printerId) || [];
            jobs = jobs.filter(j => j.id !== jobId);
            MOCK_DB.jobs.set(printerId, jobs);
            resolve();
        }, 300);
    });
  },
  
  createJob: async (printerId: string, customerName: string, file: File): Promise<void> => {
    return new Promise((resolve, reject) => {
        if (!MOCK_DB.printers.has(printerId)) {
            reject(new Error("Printer not found"));
            return;
        }
        setTimeout(() => {
            const jobs = MOCK_DB.jobs.get(printerId) || [];
            const newJob: PrintJob = {
                id: `job-${Date.now()}`,
                customerName,
                fileName: file.name,
                fileUrl: URL.createObjectURL(file), // Mock storage URL
                createdAt: Date.now(),
                printerId,
            };
            jobs.push(newJob);
            MOCK_DB.jobs.set(printerId, jobs);
            resolve();
        }, 1000);
    });
  }
};
