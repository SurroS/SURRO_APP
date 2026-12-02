import axios, {
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from "axios";
import Constants from "expo-constants";
import { secureGet } from "@/utils/storage";
import { APIErrorCode } from "@/types/api";
import { Toast } from "toastify-react-native";

export interface APIError extends Error {
  name: "APIError";
  message: string;
  code: APIErrorCode;
  status?: number;
  details?: any;
}

// Guard against repeated 401 handling (prevents infinite logout loop)
let isLoggingOut = false;

const FALLBACK_API_URL = "https://surroserver-production.up.railway.app/api/v1";
const API_BASE_URL =
  (Constants.expoConfig?.extra as any)?.apiBaseUrl ||
  process.env.EXPO_PUBLIC_API_URL ||
  FALLBACK_API_URL;

if (!API_BASE_URL) {
  console.error("[httpClient] API base URL is not set — all API calls will fail");
}

const httpClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor for authentication
httpClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    // Always add auth token if available
    try {
      const token = await secureGet("auth_token");
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (error) {
      console.error("[httpClient] Failed to get auth token:", error);
    }

    return config;
  },
  (error) => {
    console.error("[httpClient] Request error:", error);
    return Promise.reject(error);
  },
);

// Response interceptor for error handling
httpClient.interceptors.response.use(
  (response: AxiosResponse) => {
    return response;
  },
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url;
    const method = error.config?.method;
    const data = error.response?.data;

    console.error("[httpClient] Response error:", {
      url,
      method,
      status,
      data,
      message: error.message,
    });

    // ---- SESSION EXPIRED ON 401 (once only, skip if already on auth screen) ----
    if (status === 401 && !isLoggingOut) {
      isLoggingOut = true;
      console.warn("[httpClient] 401 Unauthorized — clearing auth and showing session expired modal");
      try {
        const { useAuthStore } = require("@/store/auth");
        const store = useAuthStore.getState();
        // Only trigger if user is actually authenticated (avoids loop when already on login)
        if (store.isAuthenticated) {
          if (store.logout) store.logout();
          if (store.setSessionExpired) store.setSessionExpired(true);
        }
      } catch (e) {
        console.error("[httpClient] Failed to clear auth:", e);
      }
      setTimeout(() => { isLoggingOut = false; }, 2000);
    }

    // ---- ACCOUNT SUSPENDED (403 from the server): sign out and explain ----
    if (status === 403 && data?.code === "ACCOUNT_SUSPENDED") {
      try {
        const { useAuthStore } = require("@/store/auth");
        const store = useAuthStore.getState();
        if (store.isAuthenticated && store.logout) {
          store.logout();
          Toast.show({
            text1: "Account suspended",
            text2: data.reason
              ? `Reason: ${data.reason}`
              : "Contact support for help.",
            type: "customError" as any,
          });
        }
      } catch (e) {
        console.error("[httpClient] Failed to handle suspension:", e);
      }
    }

    // Show toast for network errors
    if (!error.response) {
      Toast.show({
        text1: "Network error",
        text2: "Please check your internet connection",
        type: "customError" as any,
      });
    }

    // Create standardized error
    const apiError: APIError = {
      name: "APIError",
      message:
        error.response?.data?.message || error.message || "An error occurred",
      code: (error.response?.data?.code as APIErrorCode) || "UNKNOWN_ERROR",
      status: error.response?.status,
      details: error.response?.data,
    };

    return Promise.reject(apiError);
  },
);

// Helper functions for common HTTP methods
export const authenticatedGet = async <T = any>(
  endpoint: string,
  config?: AxiosRequestConfig,
): Promise<T> => {
  const response = await httpClient.get(endpoint, config);
  return response.data;
};

export const authenticatedPost = async <T = any>(
  endpoint: string,
  data?: any,
  config?: AxiosRequestConfig,
): Promise<T> => {
  const response = await httpClient.post(endpoint, data, config);
  return response.data;
};

export const authenticatedPut = async <T = any>(
  endpoint: string,
  data?: any,
  config?: AxiosRequestConfig,
): Promise<T> => {
  const response = await httpClient.put(endpoint, data, config);
  return response.data;
};

export const authenticatedPatch = async <T = any>(
  endpoint: string,
  data?: any,
  config?: AxiosRequestConfig,
): Promise<T> => {
  const response = await httpClient.patch(endpoint, data, config);
  return response.data;
};

export const authenticatedDelete = async <T = any>(
  endpoint: string,
  config?: AxiosRequestConfig,
): Promise<T> => {
  const response = await httpClient.delete(endpoint, config);
  return response.data;
};

export const publicGet = async <T = any>(
  endpoint: string,
  config?: AxiosRequestConfig,
): Promise<T> => {
  const response = await httpClient.get(endpoint, config);
  return response.data;
};

export const publicPost = async <T = any>(
  endpoint: string,
  data?: any,
  config?: AxiosRequestConfig,
): Promise<T> => {
  const response = await httpClient.post(endpoint, data, config);
  return response.data;
};

export default httpClient;
