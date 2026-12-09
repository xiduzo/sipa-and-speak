// Public, customer-facing pages carry their own branded shell (header +
// footer) and always render in the warm light "Barista Blend" theme. They
// must not show the dark app theme a signed-in admin picked.
const PUBLIC_SITE_PATHS = new Set([
  "/",
  "/privacy",
  "/terms",
  "/community-code",
  "/child-safety",
  "/delete-account",
]);

export function isPublicSitePath(pathname: string): boolean {
  return PUBLIC_SITE_PATHS.has(pathname);
}
