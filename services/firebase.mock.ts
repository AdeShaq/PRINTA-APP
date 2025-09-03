import type { Printer, PrintJob, User } from '../types';

// --- MOCK DATABASE PERSISTENCE ---

const DB_KEY = 'printa-mock-db';

// Helper to serialize the DB state, converting Maps to Arrays for JSON.
const serializeDb = (db: { printers: Map<string, Printer>, jobs: Map<string, PrintJob[]> }) => {
  return JSON.stringify({
    printers: Array.from(db.printers.entries()),
    jobs: Array.from(db.jobs.entries()),
  });
};

// Helper to deserialize the DB state, converting Arrays back to Maps.
const deserializeDb = (json: string | null): { printers: Map<string, Printer>, jobs: Map<string, PrintJob[]> } => {
  if (!json) {
    return {
      printers: new Map<string, Printer>(),
      jobs: new Map<string, PrintJob[]>(),
    };
  }
  try {
    const data = JSON.parse(json);
    return {
      printers: new Map(data.printers || []),
      jobs: new Map(data.jobs || []),
    };
  } catch (e) {
    console.error("Failed to parse mock DB from localStorage", e);
    return {
      printers: new Map<string, Printer>(),
      jobs: new Map<string, PrintJob[]>(),
    };
  }
};

let MOCK_DB = deserializeDb(localStorage.getItem(DB_KEY));

const saveDb = () => {
    try {
        localStorage.setItem(DB_KEY, serializeDb(MOCK_DB));
    } catch (e) {
        console.error("Failed to save mock DB to localStorage", e);
    }
};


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
            saveDb(); // Persist changes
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
    setTimeout(() => notifyListener(), 0);
    return () => {
      authStateListener = null;
    };
  }
};


// --- MOCK FIRESTORE & STORAGE ---

export const mockFirestore = {
  getPrinter: async (uid: string): Promise<Printer | null> => {
    return new Promise(resolve => {
        // Re-load DB from local storage in case it was updated in another tab/device
        MOCK_DB = deserializeDb(localStorage.getItem(DB_KEY));
        setTimeout(() => resolve(MOCK_DB.printers.get(uid) || null), 300);
    });
  },

  updatePrinter: async (uid: string, data: Partial<Printer>): Promise<void> => {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        MOCK_DB = deserializeDb(localStorage.getItem(DB_KEY));
        const currentPrinter = MOCK_DB.printers.get(uid);
        if (currentPrinter) {
          const updatedPrinter = { ...currentPrinter, ...data };
          MOCK_DB.printers.set(uid, updatedPrinter);
          saveDb();
          resolve();
        } else {
          reject(new Error("Printer not found for update."));
        }
      }, 500);
    });
  },

  getJobs: (printerId: string, callback: (jobs: PrintJob[]) => void): (() => void) => {
    const updateJobs = () => {
        const jobs = (MOCK_DB.jobs.get(printerId) || []).filter(job => {
            const isOld = (Date.now() - job.createdAt) > 24 * 60 * 60 * 1000;
            return !isOld;
        });
        if (jobs.length !== (MOCK_DB.jobs.get(printerId) || []).length) {
          MOCK_DB.jobs.set(printerId, jobs);
          saveDb();
        }
        callback(jobs.sort((a, b) => b.createdAt - a.createdAt));
    }
    
    const interval = setInterval(updateJobs, 1000);
    updateJobs();

    return () => clearInterval(interval);
  },

  deleteMultipleJobs: async (printerId: string, jobIds: string[]): Promise<void> => {
    return new Promise(resolve => {
        setTimeout(() => {
            let jobs = MOCK_DB.jobs.get(printerId) || [];
            const jobIdsSet = new Set(jobIds);
            jobs = jobs.filter(j => !jobIdsSet.has(j.id));
            MOCK_DB.jobs.set(printerId, jobs);
            saveDb(); // Persist changes
            resolve();
        }, 300);
    });
  },

  deleteJob: async (printerId: string, jobId: string): Promise<void> => {
    return new Promise(resolve => {
        setTimeout(() => {
            let jobs = MOCK_DB.jobs.get(printerId) || [];
            jobs = jobs.filter(j => j.id !== jobId);
            MOCK_DB.jobs.set(printerId, jobs);
            saveDb(); // Persist changes
            resolve();
        }, 300);
    });
  },
  
  createJob: async (printerId: string, customerName: string, file: File): Promise<void> => {
    return new Promise((resolve, reject) => {
        MOCK_DB = deserializeDb(localStorage.getItem(DB_KEY)); // Ensure DB is fresh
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
                fileUrl: URL.createObjectURL(file),
                createdAt: Date.now(),
                printerId,
            };
            jobs.push(newJob);
            MOCK_DB.jobs.set(printerId, jobs);
            saveDb(); // Persist changes
            resolve();
        }, 1000);
    });
  },

  addTempPrinter: (printer: Printer): void => {
    // This function is for the customer-side to temporarily add printer info
    // to their local storage so that file uploads can succeed.
    MOCK_DB = deserializeDb(localStorage.getItem(DB_KEY)); // Ensure DB is fresh
    if (!MOCK_DB.printers.has(printer.uid)) {
        MOCK_DB.printers.set(printer.uid, printer);
        // Also initialize an empty jobs array for this new printer
        if (!MOCK_DB.jobs.has(printer.uid)) {
            MOCK_DB.jobs.set(printer.uid, []);
        }
        saveDb();
    }
  }
};