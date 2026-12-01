/**
 * Offline format checks for Indian business identifiers (FR6). These check the shape only;
 * they do not prove a number is registered, and BizGuard never scrapes government portals.
 */

/** PAN: 5 letters, 4 digits, 1 letter. e.g. ABCDE1234F */
export const PAN_PATTERN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

/** GSTIN: 2-digit state code + PAN + entity number + 'Z' + check character. e.g. 27ABCDE1234F1Z5 */
export const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

/** Udyam registration number. e.g. UDYAM-MH-01-0001234 */
export const UDYAM_PATTERN = /^UDYAM-[A-Z]{2}-[0-9]{2}-[0-9]{7}$/;

export const clean = (v: string) => v.trim().toUpperCase();

export const isValidPan = (v: string) => PAN_PATTERN.test(clean(v));
export const isValidGstin = (v: string) => GSTIN_PATTERN.test(clean(v));
export const isValidUdyam = (v: string) => UDYAM_PATTERN.test(clean(v));

/** A GSTIN embeds the holder's PAN in characters 3-12. */
export const gstinMatchesPan = (gstin: string, pan: string) => clean(gstin).slice(2, 12) === clean(pan);
