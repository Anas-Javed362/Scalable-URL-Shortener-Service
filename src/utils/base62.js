'use strict';

const BASE62_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const BASE = BigInt(BASE62_CHARS.length); // 62n

/**
 * Encodes a non-negative integer (or BigInt) to a Base62 string.
 * @param {number|BigInt} num - The number to encode.
 * @returns {string} Base62-encoded string.
 */
const encode = (num) => {
  let n = typeof num === 'bigint' ? num : BigInt(num);

  if (n === 0n) return BASE62_CHARS[0];

  let result = '';
  while (n > 0n) {
    result = BASE62_CHARS[Number(n % BASE)] + result;
    n = n / BASE;
  }
  return result;
};

/**
 * Decodes a Base62 string back to a BigInt.
 * @param {string} str - The Base62 string to decode.
 * @returns {BigInt} Decoded number as BigInt.
 */
const decode = (str) => {
  let result = 0n;
  for (const char of str) {
    const idx = BASE62_CHARS.indexOf(char);
    if (idx === -1) throw new Error(`Invalid Base62 character: '${char}'`);
    result = result * BASE + BigInt(idx);
  }
  return result;
};

module.exports = { encode, decode };
