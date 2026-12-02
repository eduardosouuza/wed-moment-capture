const ITERATIONS = 210000;
function hex(bytes: Uint8Array) { return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join(''); }
async function derive(password: string, salt: Uint8Array, iterations: number) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new Uint8Array(salt), iterations }, key, 256)));
}
export async function hashEventPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2:${ITERATIONS}:${hex(salt)}:${await derive(password, salt, ITERATIONS)}`;
}
export async function verifyEventPassword(password: string, stored: string | null) {
  if (!stored) return false;
  let actual: string;
  let expected: string;
  if (/^[a-f0-9]{64}$/.test(stored)) {
    // Compatibility for existing events; hashes are now inaccessible to guests.
    actual = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(password))));
    expected = stored;
  } else {
    const parts = stored.split(':');
    if (parts.length !== 4 || parts[0] !== 'pbkdf2' || !/^\d+$/.test(parts[1]) ||
        !/^[a-f0-9]{32}$/.test(parts[2]) || !/^[a-f0-9]{64}$/.test(parts[3])) return false;
    const iterations = Number(parts[1]);
    if (iterations < 100000 || iterations > 600000) return false;
    const salt = new Uint8Array(parts[2].match(/../g)!.map(b => parseInt(b, 16)));
    actual = await derive(password, salt, iterations);
    expected = parts[3];
  }
  let difference = 0;
  for (let i = 0; i < expected.length; i++) difference |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return difference === 0;
}
