import type { Printer } from '../types';

// --- Scanned Printers History ---

const SCANNED_PRINTERS_KEY = 'printa_scanned_printers';

export interface ScannedPrinterEntry {
  id: string;
  name: string;
  scannedAt: string;
}

export const getScannedPrinters = (): ScannedPrinterEntry[] => {
  try {
    const stored = localStorage.getItem(SCANNED_PRINTERS_KEY);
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
    localStorage.setItem(SCANNED_PRINTERS_KEY, JSON.stringify(updatedHistory));
  } catch (error) {
    console.error('Error saving scanned printer to localStorage:', error);
  }
};


// --- File History ---

const FILE_HISTORY_KEY = 'printa_file_history';

export interface FileHistoryEntry {
  fileName: string;
  fileType: string;
  sentAt: string;
  printerName: string;
}

export const getFileHistory = (): FileHistoryEntry[] => {
  try {
    const stored = localStorage.getItem(FILE_HISTORY_KEY);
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
    localStorage.setItem(FILE_HISTORY_KEY, JSON.stringify(updatedHistory));
  } catch (error) {
    console.error('Error saving file to localStorage:', error);
  }
};