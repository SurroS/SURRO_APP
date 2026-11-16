import Constants from "expo-constants";

const FALLBACK_API_URL = "https://surroserver-production.up.railway.app/api/v1";
const RAW_BASE =
  (Constants.expoConfig?.extra as any)?.apiBaseUrl ||
  process.env.EXPO_PUBLIC_API_URL ||
  FALLBACK_API_URL;
const API_BASE = RAW_BASE?.replace(/\/+$/, "");
const MEDIA_BASE = API_BASE?.replace(/\/api\/v1\/?$/i, "");

export const resolveProfilePicture = (
  url: string | null | undefined,
): string | null => {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  if (!MEDIA_BASE) return url;
  return `${MEDIA_BASE}${url.startsWith("/") ? "" : "/"}${url}`;
};
