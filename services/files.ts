// Download / print / share helpers for job files.
//
// Files are fetched as Blobs (see fetchJobFile) and turned into same-origin
// blob: URLs. That is what makes printing work: a page cannot call print() on
// an iframe from another origin (the old code loaded the Appwrite URL directly
// and the browser blocked it).

import { fileExtension, MIME_BY_EXTENSION } from '../shared/validation.js';

export function mimeForName(fileName: string): string {
  return MIME_BY_EXTENSION[fileExtension(fileName)] || 'application/octet-stream';
}

export function canPrintInBrowser(fileName: string): boolean {
  return ['pdf', 'jpg', 'jpeg', 'png', 'gif', 'webp', 'txt'].includes(fileExtension(fileName));
}

export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function hiddenFrame(): HTMLIFrameElement {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.tabIndex = -1;
  Object.assign(iframe.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0', visibility: 'hidden' });
  return iframe;
}

function removeLater(iframe: HTMLIFrameElement, url: string) {
  // Keep the frame alive while the print dialog is open; afterprint fires when it closes.
  const cleanup = () => {
    iframe.remove();
    URL.revokeObjectURL(url);
  };
  iframe.contentWindow?.addEventListener('afterprint', () => setTimeout(cleanup, 500));
  setTimeout(cleanup, 5 * 60 * 1000);
}

/**
 * Open the browser's print dialog for a PDF, image or text file.
 * Resolves once the dialog was opened; rejects if the browser refused.
 */
export function printBlob(blob: Blob, fileName: string): Promise<void> {
  const ext = fileExtension(fileName);
  const typed = blob.type && blob.type !== 'application/octet-stream' ? blob : new Blob([blob], { type: mimeForName(fileName) });
  const url = URL.createObjectURL(typed);
  const iframe = hiddenFrame();

  return new Promise((resolve, reject) => {
    const fail = (err: unknown) => {
      iframe.remove();
      URL.revokeObjectURL(url);
      reject(err instanceof Error ? err : new Error('Printing failed.'));
    };

    const printNow = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        removeLater(iframe, url);
        resolve();
      } catch (err) {
        fail(err);
      }
    };

    if (ext === 'pdf' || ext === 'txt') {
      iframe.onload = () => setTimeout(printNow, 300);
      iframe.onerror = fail;
      iframe.src = url;
      document.body.appendChild(iframe);
      return;
    }

    // Images: wrap in a minimal same-origin document so the page fits the paper.
    // No inline script (blocked by our CSP): the parent waits for the image, then prints.
    iframe.onload = () => {
      const doc = iframe.contentDocument;
      if (!doc) return fail(new Error('Printing failed.'));
      const style = doc.createElement('style');
      style.textContent = '@page{margin:10mm}html,body{margin:0;height:100%}img{display:block;max-width:100%;max-height:100vh;margin:auto;object-fit:contain}';
      const img = doc.createElement('img');
      img.alt = '';
      doc.head.appendChild(style);
      doc.body.appendChild(img);
      img.onload = () => setTimeout(printNow, 100);
      img.onerror = () => fail(new Error('This image could not be loaded.'));
      img.src = url;
    };
    iframe.srcdoc = '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body></body></html>';
    document.body.appendChild(iframe);
  });
}

export async function shareBlob(blob: Blob, fileName: string, text: string): Promise<'shared' | 'unsupported' | 'cancelled'> {
  const file = new File([blob], fileName, { type: blob.type || mimeForName(fileName) });
  if (!navigator.share || !navigator.canShare?.({ files: [file] })) return 'unsupported';
  try {
    await navigator.share({ files: [file], title: fileName, text });
    return 'shared';
  } catch (err: any) {
    if (err?.name === 'AbortError') return 'cancelled';
    throw err;
  }
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function formatNaira(amount: number | null | undefined): string | null {
  if (amount === null || amount === undefined) return null;
  return `₦${amount.toLocaleString('en-NG')}`;
}
