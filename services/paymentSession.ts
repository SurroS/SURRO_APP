import Constants from "expo-constants";
import { secureDelete, secureGet, secureSet } from "@/utils/storage";
import type { PaymentGatewayId } from "./paymentApi";

const PAYMENT_SESSION_KEY = "payment_session";

// Hosts a payment callback may legitimately redirect to. The webview only
// treats a navigation as a completed payment when it comes from one of these
// origins and carries the reference we initiated. Override with
// EXPO_PUBLIC_PAYMENT_CALLBACK_HOSTS="host1,host2".
const DEFAULT_CALLBACK_HOSTS = [
  "surrosantara.com",
  "www.surrosantara.com",
  "surro.app",
  "www.surro.app",
];

export interface PaymentSession {
  reference: string;
  gateway: PaymentGatewayId;
  amount: number;
  createdAt: string;
}

function apiHost(): string | null {
  const base =
    (Constants.expoConfig?.extra as any)?.apiBaseUrl ||
    process.env.EXPO_PUBLIC_API_URL;
  if (!base) return null;
  const match = /^https?:\/\/([^/?#]+)/i.exec(base);
  return match ? match[1].split(":")[0].toLowerCase() : null;
}

export function getAllowedCallbackHosts(): string[] {
  const configured = (process.env.EXPO_PUBLIC_PAYMENT_CALLBACK_HOSTS || "")
    .split(",")
    .map((host: string) => host.trim().toLowerCase())
    .filter(Boolean);
  if (configured.length > 0) return configured;

  const host = apiHost();
  return host ? [...DEFAULT_CALLBACK_HOSTS, host] : DEFAULT_CALLBACK_HOSTS;
}

export function isAllowedCallbackUrl(url: string): boolean {
  if (!url) return false;
  const match = /^https:\/\/([^/?#]+)/i.exec(url);
  if (!match) return false;

  const host = match[1].split(":")[0].toLowerCase();
  return getAllowedCallbackHosts().includes(host);
}

export async function savePaymentSession(
  session: PaymentSession,
): Promise<void> {
  await secureSet(PAYMENT_SESSION_KEY, JSON.stringify(session));
}

export async function loadPaymentSession(): Promise<PaymentSession | null> {
  const raw = await secureGet(PAYMENT_SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as PaymentSession;
    if (!parsed?.reference || !parsed?.gateway) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function clearPaymentSession(): Promise<void> {
  await secureDelete(PAYMENT_SESSION_KEY);
}
