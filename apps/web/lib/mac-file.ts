/** Only read disk images small enough to check in one Web Crypto operation. */
export async function matchesMacDownload(file: File, expected: string): Promise<boolean> {
  if (!/^[a-f0-9]{64}$/.test(expected) || !file.name.toLowerCase().endsWith('.dmg') ||
      !file.size || file.size > 512 * 1024 * 1024) return false;
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('') === expected;
}
