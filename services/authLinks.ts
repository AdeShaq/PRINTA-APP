// Appwrite email links (password reset, email verification) come back as
// https://host/?userId=…&secret=…#/route  or  https://host/#/route?userId=…&secret=…
// depending on how the redirect URL was rewritten. Read both, then scrub the
// secret from the address bar so it does not linger in history or leak via Referer.

export function readAuthLinkParams(): { userId: string | null; secret: string | null } {
  const fromSearch = new URLSearchParams(window.location.search);
  const hash = window.location.hash;
  const q = hash.indexOf('?');
  const fromHash = new URLSearchParams(q >= 0 ? hash.slice(q + 1) : '');
  return {
    userId: fromSearch.get('userId') || fromHash.get('userId'),
    secret: fromSearch.get('secret') || fromHash.get('secret'),
  };
}

export function scrubAuthLinkParams() {
  const hash = window.location.hash;
  const q = hash.indexOf('?');
  const cleanHash = q >= 0 ? hash.slice(0, q) : hash;
  window.history.replaceState(null, '', `${window.location.pathname}${cleanHash}`);
}
