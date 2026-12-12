import { desDecryptHex, desEcbEncrypt, desEncryptHex, fromHex, toHex } from './des';

// Expected values generated with OpenSSL 3.6 (legacy provider):
//   printf '%s' "$s" | openssl enc -des-ecb -provider legacy -provider default -K 3132333435363738 -nosalt
const KEY = '12345678';
const VECTORS: [string, string][] = [
  ['hello', 'BA16C6A0257125AF'],
  ['9999999999', '0734338091244AE9C68BFCE75C848A34'],
  ['{"brand":"VW","signStamp":0}', '284EDA23FA1DB7563D87F5B13AC64631201F075F2534881D2524A9BA14159DEF'],
  ['', 'FEB959B7D4642FCB'],
  ['Ā€😀', 'EB604E4F04C8AFDF7671AD0626BB47B3'],
];

describe('DES-ECB/PKCS7', () => {
  it('matches the FIPS textbook block', () => {
    // Classic worked example: key 133457799BBCDFF1, block 0123456789ABCDEF.
    const out = desEcbEncrypt(fromHex('0123456789ABCDEF'), fromHex('133457799BBCDFF1'));
    expect(toHex(out).slice(0, 16)).toBe('85E813540F0AB405');
  });

  it.each(VECTORS)('encrypts %j like OpenSSL', (plain, hex) => {
    expect(desEncryptHex(plain, KEY)).toBe(hex);
  });

  it.each(VECTORS)('decrypts back to %j', (plain, hex) => {
    expect(desDecryptHex(hex, KEY)).toBe(plain);
    expect(desDecryptHex(hex.toLowerCase(), KEY)).toBe(plain);
  });

  it('rejects the wrong key via padding check', () => {
    expect(() => desDecryptHex('BA16C6A0257125AF', '87654321')).toThrow();
  });

  it('rejects malformed input', () => {
    expect(() => desDecryptHex('ABC', KEY)).toThrow();
    expect(() => desEncryptHex('x', 'short')).toThrow(RangeError);
  });
});
