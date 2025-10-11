import type { Printer } from '../types';

// --- Customer ID Management ---

const CUSTOMER_ID_KEY = 'printa_customer_id';

const getCustomerId = (): string => {
    const cookies = document.cookie.split(';').map(c => c.trim());
    const existingCookie = cookies.find(c => c.startsWith(`${CUSTOMER_ID_KEY}=`));

    if (existingCookie) {
        return existingCookie.split('=')[1];
    }

    const newId = `customer_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
    const expiryDate = new Date();
    expiryDate.setFullYear(expiryDate.getFullYear() + 1); // Set cookie to expire in 1 year
    document.cookie = `${CUSTOMER_ID_KEY}=${newId};expires=${expiryDate.toUTCString()};path=/;SameSite=Lax`;

    return newId;
};

// --- Scanned Printers History ---

const getScannedPrintersKey = () => `printa_scanned_printers_${getCustomerId()}`;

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

const getFileHistoryKey = () => `printa_file_history_${getCustomerId()}`;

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