export const demoPreviewKey = "rms-demo-preview";
export function demoHostname(hostname: string) {
  return hostname.endsWith(".vercel.app");
}
export function isBrowserDemo() {
  if (typeof window === "undefined") return false;
  const preview =
    new URLSearchParams(window.location.search).get("demo") === "1";
  if (preview) {
    try {
      sessionStorage.setItem(demoPreviewKey, "true");
    } catch {
      /* The data layer reports unavailable storage. */
    }
  }
  if (demoHostname(window.location.hostname) || preview) return true;
  try {
    return sessionStorage.getItem(demoPreviewKey) === "true";
  } catch {
    return false;
  }
}
