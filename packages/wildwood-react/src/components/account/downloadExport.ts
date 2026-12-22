import type { AccountDataExport } from '@wildwood/core';

/** Saves an account export in the browser as a file download. No-op outside a DOM. */
export function downloadAccountExport(exported: AccountDataExport): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function')
    return;
  const blob = new Blob([exported.content], { type: exported.contentType || 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = exported.fileName || 'account-export.json';
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoke after the click has been dispatched, so the browser has the object URL when it reads it.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
