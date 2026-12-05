const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function bytesToBase64(bytes: Uint8Array): string {
  let result = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
    result += alphabet[a >> 2] + alphabet[((a & 3) << 4) | ((b ?? 0) >> 4)]
      + (b === undefined ? '=' : alphabet[((b & 15) << 2) | ((c ?? 0) >> 6)])
      + (c === undefined ? '=' : alphabet[c & 63]);
  }
  return result;
}

export function base64ToBytes(input: string): Uint8Array {
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(input)) {
    throw new Error('Payload Base64 non valido.');
  }
  const result: number[] = [];
  for (let i = 0; i < input.length; i += 4) {
    const a = alphabet.indexOf(input[i]), b = alphabet.indexOf(input[i + 1]);
    const c = alphabet.indexOf(input[i + 2]), d = alphabet.indexOf(input[i + 3]);
    result.push((a << 2) | (b >> 4));
    if (c >= 0) result.push(((b & 15) << 4) | (c >> 2));
    if (d >= 0) result.push(((c & 3) << 6) | d);
  }
  return Uint8Array.from(result);
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0').toUpperCase()).join(' ');
}

export function hexToBytes(input: string): Uint8Array {
  const value = input.replace(/\s/g, '');
  if (!/^(?:[0-9a-fA-F]{2})*$/.test(value)) throw new Error('HEX non valido: servono coppie di cifre.');
  return Uint8Array.from(value.match(/../g) ?? [], (pair) => parseInt(pair, 16));
}

export function utf8ToBytes(input: string): Uint8Array {
  const bytes: number[] = [];
  for (const character of input) {
    let cp = character.codePointAt(0)!;
    if (cp >= 0xd800 && cp <= 0xdfff) cp = 0xfffd;
    if (cp < 0x80) bytes.push(cp);
    else if (cp < 0x800) bytes.push(0xc0 | (cp >> 6), 0x80 | (cp & 63));
    else if (cp < 0x10000) bytes.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
    else bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
  }
  return Uint8Array.from(bytes);
}

export function bytesToUtf8(bytes: Uint8Array): string {
  let text = '';
  for (let i = 0; i < bytes.length;) {
    const first = bytes[i];
    const length = first < 128 ? 1 : first >= 0xc2 && first <= 0xdf ? 2
      : first >= 0xe0 && first <= 0xef ? 3 : first >= 0xf0 && first <= 0xf4 ? 4 : 0;
    let cp = first & (length === 1 ? 127 : length === 2 ? 31 : length === 3 ? 15 : 7);
    let valid = length > 0 && i + length <= bytes.length;
    for (let j = 1; valid && j < length; j++) {
      valid = (bytes[i + j] & 0xc0) === 0x80;
      cp = (cp << 6) | (bytes[i + j] & 63);
    }
    valid = valid && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff)
      && (length < 2 || cp >= (length === 2 ? 0x80 : length === 3 ? 0x800 : 0x10000));
    text += valid ? String.fromCodePoint(cp) : '\uFFFD';
    i += valid ? length : 1;
  }
  return text;
}
