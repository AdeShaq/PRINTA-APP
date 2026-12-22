import type { Printer } from '../types';

// --- Customer identity ---
//
// The customer's identity is their anonymous Appwrite session (see
// ensureCustomerSession in ./appwrite). That ID is what the server records on
// jobs and receipts, and what row permissions are checked against.
//
// Local history (scanned printers, sent files) is stored only in this browser
// under a separate local key, kept from earlier versions so nobody loses it.

const LOCAL_HISTORY_ID_KEY = 'printa_customer_id';
let customerSessionId: string | null = null;

export const setCustomerSessionId = (id: string) => {
    customerSessionId = id;
};

/** The current customer's session ID, or '' before the session is ready. */
export const getCustomerId = (): string => customerSessionId ?? '';

const getLocalHistoryId = (): string => {
    let id = localStorage.getItem(LOCAL_HISTORY_ID_KEY);
    if (id) return id;
    id = `customer_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
    localStorage.setItem(LOCAL_HISTORY_ID_KEY, id);
    return id;
};

// --- Scanned Printers History ---

const getScannedPrintersKey = () => `printa_scanned_printers_${getLocalHistoryId()}`;

export interface ScannedPrinterEntry {
  id: string;
  name: string;
  scannedAt: string;
}

export const getScannedPrinters = (): ScannedPrinterEntry[] => {
  try {
    const stored = localStorage.getItem(getScannedPrintersKey());
    return stored ? JSON.parse(stored) : [];
  } catch (error) {
    console.error('Error reading scanned printers from localStorage:', error);
    return [];
  }
};

export const addScannedPrinter = (printer: Printer) => {
  if (!printer || !printer.uid) return;
  const history = getScannedPrinters();
  const now = new Date().toISOString();

  const newEntry: ScannedPrinterEntry = {
    id: printer.uid,
    name: printer.fullName,
    scannedAt: now,
  };

  // Avoid duplicates: remove existing entry for the same printer and add the new one to the top.
  const filteredHistory = history.filter(p => p.id !== printer.uid);
  const updatedHistory = [newEntry, ...filteredHistory];

  try {
    localStorage.setItem(getScannedPrintersKey(), JSON.stringify(updatedHistory));
  } catch (error) {
    console.error('Error saving scanned printer to localStorage:', error);
  }
};


// --- File History ---

const getFileHistoryKey = () => `printa_file_history_${getLocalHistoryId()}`;

export interface FileHistoryEntry {
  fileName: string;
  fileType: string;
  sentAt: string;
  printerName: string;
}

export const getFileHistory = (): FileHistoryEntry[] => {
  try {
    const stored = localStorage.getItem(getFileHistoryKey());
    return stored ? JSON.parse(stored) : [];
  } catch (error) {
    console.error('Error reading file history from localStorage:', error);
    return [];
  }
};

export const addFileToHistory = (file: File, printerName: string) => {
  if (!file || !printerName) return;
  const history = getFileHistory();
  const now = new Date().toISOString();

  const newEntry: FileHistoryEntry = {
    fileName: file.name,
    fileType: file.type,
    sentAt: now,
    printerName,
  };

  const updatedHistory = [newEntry, ...history];

  try {
    localStorage.setItem(getFileHistoryKey(), JSON.stringify(updatedHistory));
  } catch (error) {
    console.error('Error saving file to localStorage:', error);
  }
};