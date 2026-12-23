// Native WebViews have a localhost origin; links must point to the public website.
export function publicOrigin(base = import.meta.env?.VITE_PUBLIC_APP_URL || globalThis.location?.origin) {
  return new URL('/', base).origin;
}

export function inviteUrl(code, base) {
  const url = new URL('/', publicOrigin(base));
  url.searchParams.set('join', code);
  return url.href;
}
