export function hasWebCrypto(): boolean {
  return (
    typeof window !== "undefined" &&
    window.isSecureContext &&
    typeof crypto !== "undefined" &&
    Boolean(crypto.subtle)
  );
}
