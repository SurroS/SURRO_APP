import { secureDelete, secureGet, secureSet } from "@/utils/storage";

const PENDING_REFERRAL_KEY = "pending_referral_code";
const REFERRAL_CODE_PATTERN = /^[A-Z0-9_-]{3,32}$/;

export function normalizeReferralCode(
  raw: string | string[] | null | undefined,
): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return null;
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    // keep the raw value when it is not URI-encoded
  }
  const code = decoded.trim().toUpperCase();
  return REFERRAL_CODE_PATTERN.test(code) ? code : null;
}

export async function storePendingReferral(code: string): Promise<void> {
  await secureSet(PENDING_REFERRAL_KEY, code);
}

export async function getPendingReferral(): Promise<string | null> {
  return normalizeReferralCode(await secureGet(PENDING_REFERRAL_KEY));
}

export async function clearPendingReferral(): Promise<void> {
  await secureDelete(PENDING_REFERRAL_KEY);
}
