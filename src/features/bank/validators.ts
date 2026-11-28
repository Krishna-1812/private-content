/** Checks for bank identifiers. Pure. A failed check is a warning, never a block. */

export const compactUpper = (v: string) => v.replace(/[\s-]/g, '').toUpperCase();

/** Indian Financial System Code: 4 letters (bank), 0, 6 letters/digits (branch). */
export const ifscValid = (v: string) => /^[A-Z]{4}0[A-Z0-9]{6}$/.test(compactUpper(v));

/** SWIFT / BIC: bank (4) + country (2) + location (2) + optional branch (3). */
export const swiftValid = (v: string) => /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(compactUpper(v));

/** IBAN with the ISO 13616 mod-97 check. */
export function ibanValid(v: string): boolean {
  const s = compactUpper(v);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)) return false;
  const moved = s.slice(4) + s.slice(0, 4);
  let rem = 0;
  for (const ch of moved) {
    const n = ch >= 'A' && ch <= 'Z' ? String(ch.charCodeAt(0) - 55) : ch;
    for (const d of n) rem = (rem * 10 + Number(d)) % 97;
  }
  return rem === 1;
}

/** "DE89 3704 0044 0532 0130 00" */
export const formatIban = (v: string) => compactUpper(v).replace(/(.{4})(?=.)/g, '$1 ');

/** UPI ID (VPA): handle@provider. */
export const upiValid = (v: string) => /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9]{1,63}$/.test(v.trim());

/** Indian account numbers are 9–18 digits. */
export const accountNumberLooksIndian = (v: string) => /^\d{9,18}$/.test(v.replace(/\s/g, ''));

/** MICR: 9 digits. */
export const micrValid = (v: string) => /^\d{9}$/.test(v.replace(/\s/g, ''));

/** Banks by their IFSC prefix, so the bank name fills itself in. */
export const IFSC_BANKS: Record<string, string> = {
  SBIN: 'State Bank of India',
  HDFC: 'HDFC Bank',
  ICIC: 'ICICI Bank',
  UTIB: 'Axis Bank',
  KKBK: 'Kotak Mahindra Bank',
  PUNB: 'Punjab National Bank',
  BARB: 'Bank of Baroda',
  CNRB: 'Canara Bank',
  UBIN: 'Union Bank of India',
  IDIB: 'Indian Bank',
  BKID: 'Bank of India',
  MAHB: 'Bank of Maharashtra',
  CBIN: 'Central Bank of India',
  IOBA: 'Indian Overseas Bank',
  UCBA: 'UCO Bank',
  PSIB: 'Punjab & Sind Bank',
  YESB: 'Yes Bank',
  INDB: 'IndusInd Bank',
  IDFB: 'IDFC FIRST Bank',
  FDRL: 'Federal Bank',
  RATN: 'RBL Bank',
  AUBL: 'AU Small Finance Bank',
  KARB: 'Karnataka Bank',
  KVBL: 'Karur Vysya Bank',
  SIBL: 'South Indian Bank',
  CIUB: 'City Union Bank',
  TMBL: 'Tamilnad Mercantile Bank',
  DBSS: 'DBS Bank India',
  SCBL: 'Standard Chartered',
  HSBC: 'HSBC',
  CITI: 'Citibank',
  DLXB: 'Dhanlaxmi Bank',
  JAKA: 'J&K Bank',
  ESFB: 'Equitas Small Finance Bank',
  USFB: 'Ujjivan Small Finance Bank',
  AIRP: 'Airtel Payments Bank',
  PYTM: 'Paytm Payments Bank',
  IPOS: 'India Post Payments Bank',
};

export function bankFromIfsc(ifsc: string): string | null {
  const s = compactUpper(ifsc);
  return s.length >= 4 ? (IFSC_BANKS[s.slice(0, 4)] ?? null) : null;
}

export function maskAccount(v: string): string {
  const s = v.replace(/\s/g, '');
  return s.length <= 4 ? s : `••••${s.slice(-4)}`;
}
