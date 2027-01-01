/**
 * crypto.js — التشفير المحلي: SHA-256 (مع بديل يعمل دون HTTPS) + AES-GCM للمزامنة والنسخ
 */
(function (global) {
  'use strict';

  const Manasat = (global.Manasat = global.Manasat || {});

  function hasSubtleCrypto() {
    return Boolean(global.crypto && global.crypto.subtle);
  }

  /**
   * بديل نقي بلغة JavaScript لخوارزمية SHA-256 لضمان العمل التام حتى عبر file://
   */
  function sha256Fallback(ascii) {
    const mathPow = Math.pow;
    const maxWord = mathPow(2, 32);
    let result = '';
    const words = [];
    const utf8 = unescape(encodeURIComponent(ascii));
    const asciiBitLength = utf8.length * 8;

    const hash = [];
    const k = [];
    let primeCounter = 0;
    const isComposite = {};

    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (let i = 0; i < 313; i += candidate) {
          isComposite[i] = candidate;
        }
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }

    const padded = utf8 + '\x80';
    let padLen = padded.length;
    while (padLen % 64 !== 56) padLen++;
    const full = padded + '\x00'.repeat(padLen - padded.length);

    for (let i = 0; i < full.length; i++) {
      const j = full.charCodeAt(i);
      words[i >> 2] |= j << ((3 - (i % 4)) * 8);
    }
    words[words.length] = (asciiBitLength / maxWord) | 0;
    words[words.length] = asciiBitLength;

    for (let j = 0; j < words.length;) {
      const w = words.slice(j, (j += 16));
      const oldHash = hash.slice(0, 8);

      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15];
        const w2 = w[i - 2];

        const a = hash[0];
        const e = hash[4];
        const temp1 =
          hash[7] +
          (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) +
          ((e & hash[5]) ^ (~e & hash[6])) +
          k[i] +
          (w[i] =
            i < 16
              ? w[i]
              : (w[i - 16] +
                  (((w15 >>> 7) | (w15 << 25)) ^ ((w15 >>> 18) | (w15 << 14)) ^ (w15 >>> 3)) +
                  w[i - 7] +
                  (((w2 >>> 17) | (w2 << 15)) ^ ((w2 >>> 19) | (w2 << 13)) ^ (w2 >>> 10))) |
                0);

        const temp2 =
          (((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));

        hash.unshift((temp1 + temp2) | 0);
        hash[4] = (hash[4] + temp1) | 0;
        hash.pop();
      }

      for (let i = 0; i < 8; i++) {
        hash[i] = (hash[i] + oldHash[i]) | 0;
      }
    }

    for (let i = 0; i < 8; i++) {
      for (let j = 3; j >= 0; j--) {
        const b = (hash[i] >> (j * 8)) & 255;
        result += (b < 16 ? '0' : '') + b.toString(16);
      }
    }
    return result;
  }

  async function sha256(text) {
    const str = String(text || '');
    if (hasSubtleCrypto()) {
      const data = new TextEncoder().encode(str);
      const digest = await global.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
    return sha256Fallback(str);
  }

  function generateSalt(byteLength = 16) {
    const bytes = new Uint8Array(byteLength);
    if (global.crypto && global.crypto.getRandomValues) {
      global.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < byteLength; i++) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  function bytesToBase64(bytes) {
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  function base64ToBytes(b64) {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  async function deriveAesKey(passphrase, saltBytes) {
    const enc = new TextEncoder();
    const keyMaterial = await global.crypto.subtle.importKey(
      'raw',
      enc.encode(passphrase),
      { name: 'PBKDF2' },
      false,
      ['deriveKey']
    );
    return global.crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: saltBytes,
        iterations: 120000,
        hash: 'SHA-256',
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function encryptAES(plaintext, passphrase) {
    if (!hasSubtleCrypto()) {
      throw new Error('تشفير AES-GCM يتطلب سياقاً آمناً (HTTPS أو localhost).');
    }
    if (!passphrase) {
      throw new Error('يرجى إدخال عبارة سرية لتشفير البيانات.');
    }
    const salt = new Uint8Array(16);
    const iv = new Uint8Array(12);
    global.crypto.getRandomValues(salt);
    global.crypto.getRandomValues(iv);

    const key = await deriveAesKey(passphrase, salt);
    const encoded = new TextEncoder().encode(plaintext);
    const cipherBuf = await global.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);

    return {
      encrypted: true,
      alg: 'AES-256-GCM',
      kdf: 'PBKDF2-SHA256',
      salt: bytesToBase64(salt),
      iv: bytesToBase64(iv),
      ciphertext: bytesToBase64(new Uint8Array(cipherBuf)),
    };
  }

  async function decryptAES(payload, passphrase) {
    if (!hasSubtleCrypto()) {
      throw new Error('فك تشفير AES-GCM يتطلب سياقاً آمناً (HTTPS أو localhost).');
    }
    if (!payload || !payload.encrypted || !payload.ciphertext) {
      throw new Error('صيغة الملف المشفّر غير صالحة.');
    }
    const salt = base64ToBytes(payload.salt);
    const iv = base64ToBytes(payload.iv);
    const cipherBytes = base64ToBytes(payload.ciphertext);

    const key = await deriveAesKey(passphrase, salt);
    try {
      const plainBuf = await global.crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipherBytes);
      return new TextDecoder().decode(plainBuf);
    } catch (_) {
      throw new Error('عبارة فك التشفير غير صحيحة أو البيانات تالفة.');
    }
  }


  async function generateDeviceKey() {
    if (!hasSubtleCrypto()) return null;
    try {
      return await global.crypto.subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        false, // غير قابل للاستخراج (Non-extractable CryptoKey)
        ['encrypt', 'decrypt']
      );
    } catch (_) {
      return null;
    }
  }

  async function encryptWithCryptoKey(plaintext, cryptoKey) {
    if (!hasSubtleCrypto() || !cryptoKey) {
      throw new Error('مفتاح التشفير المحلي غير متاح في هذه البيئة.');
    }
    const iv = new Uint8Array(12);
    global.crypto.getRandomValues(iv);
    const encoded = new TextEncoder().encode(String(plaintext));
    const cipherBuf = await global.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cryptoKey, encoded);
    return {
      __vaultEncrypted: true,
      alg: 'AES-256-GCM-KEY',
      iv: bytesToBase64(iv),
      ciphertext: bytesToBase64(new Uint8Array(cipherBuf)),
    };
  }

  async function decryptWithCryptoKey(envelope, cryptoKey) {
    if (!hasSubtleCrypto() || !cryptoKey || !envelope || !envelope.__vaultEncrypted) {
      throw new Error('تعذّر فك تشفير الخزنة المحلية.');
    }
    const iv = base64ToBytes(envelope.iv);
    const cipherBytes = base64ToBytes(envelope.ciphertext);
    const plainBuf = await global.crypto.subtle.decrypt({ name: 'AES-GCM', iv }, cryptoKey, cipherBytes);
    return new TextDecoder().decode(plainBuf);
  }

  Manasat.Crypto = {
    hasSubtleCrypto,
    sha256,
    generateSalt,
    encryptAES,
    decryptAES,
    generateDeviceKey,
    encryptWithCryptoKey,
    decryptWithCryptoKey,
  };
})(window);
