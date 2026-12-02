import authApi from "@/services/authApi";
import { publicPost } from "@/services/httpClient";
import { resetBootstrap } from "@/services/appBootstrapper";
import {
  ChangePasswordRequest,
  GoogleAuth,
  AppleAuth,
  LoginCredentials,
  OtpVerification,
  RegisterCredentials,
  ResetPasswordConfirm,
  ResetPasswordRequest,
  User,
} from "@/types/auth";
import { secureDelete, secureGet, secureSet } from "@/utils/storage";
import { unregisterPushToken } from "@/services/notificationApi";
import { clearPendingReferral } from "@/lib/referral";
import {
  activateAccountSession,
  getActiveAccountId,
  invalidateAccountSession,
  registerAccountCleanup,
  waitForAccountCleanup,
} from "@/services/accountSession";
import { disconnectSocket } from "@/lib/socket";
import { router } from "expo-router";
import { StateCreator } from "zustand";
import { AuthStore } from "./types";

const DEV_AUTH_EMAIL = "dev@surro.local";
const DEV_AUTH_PASSWORD = "DevSurro123!";
const DEV_AUTH_TOKEN = "dev-auth-token";

const DEV_AUTH_USER: User = {
  id: "dev-user",
  userId: "dev-user",
  email: DEV_AUTH_EMAIL,
  token: DEV_AUTH_TOKEN,
  role: "SURROGATE",
  isVerified: true,
  isApproved: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  isOnline: true,
  lastSeen: new Date().toISOString(),
  kycStatus: "NOT_STARTED",
  referralCode: "DEV",
  wallet: {
    id: "dev-wallet",
    userId: "dev-user",
    balance: 0,
    currency: "NGN",
  },
};

const clearStaleAccountData = async () => {
  const cleanup = import("@/services/accountCleanup")
    .then(({ clearAccountState }) => clearAccountState())
    .catch((error) => {
      console.error("Failed to clear stale account data:", error);
    });
  registerAccountCleanup(cleanup);
  await cleanup;
};

export const createAuthSlice: StateCreator<AuthStore> = (set, get) => ({
  user: null,
  userId: "",
  token: null,
  isAuthenticated: false,
  isLoading: false,
  requiresOtp: false,
  tempEmail: null,
  referralSource: null,
  referralCode: null,
  error: null,

  login: async (credentials: LoginCredentials) => {
    try {
      set({ isLoading: true, error: null });

      const response = await authApi.login(credentials);

      const { user, accessToken, requiresOtp } = response;

            if (requiresOtp) {
        set({
          isLoading: false,
          requiresOtp: true,
          tempEmail: credentials.email,
          error: null,
        });
        return;
      }

      if (!user) {
        throw new Error("Authentication response missing user data");
      }

      const previousUserId = get().user?.id;
      if (previousUserId && previousUserId !== user.id) {
        await get().logout();
      } else if (!previousUserId) {
        await clearStaleAccountData();
      }
      await waitForAccountCleanup();
      activateAccountSession(user.id);

      set({
        user,
        userId: user.id || "",
        token: accessToken,
        isAuthenticated: true,
        isLoading: false,
        requiresOtp: false,
        error: null,
        // Keep onboarding selection in sync FROM the authoritative server role (M28).
        ...((user as any)?.role ? { selectedRole: (user as any).role } : {}),
      } as any);

      if (accessToken && typeof accessToken === "string") {
        await secureSet("auth_token", accessToken);
      }
    } catch (error: any) {
      set({
        isLoading: false,
        error: error.response?.data?.message || "Login failed",
      });
      throw error;
    }
  },

  register: async (credentials: RegisterCredentials) => {
        const data = {
      email: credentials.email,
      password: credentials.password,
      role: credentials.role,
      referralCode: credentials.referralCode,
    };
    try {
      set({ isLoading: true, error: null });

      await authApi.signup(data);
      // The referral code was submitted with this signup; don't reuse it.
      await clearPendingReferral();
      set({
        isLoading: false,
        requiresOtp: true,
        tempEmail: credentials.email,
        referralCode: null,
        referralSource: null,
        error: null,
      });
          } catch (error: any) {
      set({
        isLoading: false,
        error: error.response?.data?.message || "Registration failed",
      });
            throw error;
    }
  },

  verifyOtp: async (verification: OtpVerification) => {
        try {
      set({ isLoading: true, error: null });

      const response = await authApi.verifyOTP(verification);
            // OTP verification only returns a message, no user/token
      // User needs to login after verification
      router.replace("/(auth)/login");
      set({
        isLoading: false,
        requiresOtp: false,
        tempEmail: null,
        error: null,
      });
    } catch (error: any) {
            set({
        isLoading: false,
        error: error.response?.data?.message || "OTP verification failed",
      });
      throw error;
    }
  },

  resendOtp: async (email: string) => {
    try {
      set({ isLoading: true, error: null });

      await authApi.resendOTP({ email });

      set({
        isLoading: false,
        error: null,
      });
    } catch (error: any) {
      set({
        isLoading: false,
        error: error.response?.data?.message || "Failed to resend OTP",
      });
      throw error;
    }
  },

  forgotPassword: async (request: ResetPasswordRequest) => {
    try {
      set({ isLoading: true, error: null });

      await authApi.forgotPassword(request);
      set({
        isLoading: false,
        requiresOtp: true,
        tempEmail: request.email,
        error: null,
      });
    } catch (error: any) {
      set({
        isLoading: false,
        error: error.response?.data?.message || "Password reset request failed",
      });
      throw error;
    }
  },

  resetPassword: async (request: ResetPasswordConfirm) => {
    try {
      set({ isLoading: true, error: null });
      // Server strict DTO accepts only { email, otp, newPassword }.
      // Confirmation is validated locally via useResetPasswordForm.
      const { newPasswordConfirmation: _confirm, ...apiRequest } = request;
      await authApi.resetPassword(apiRequest);

      set({
        isLoading: false,
        requiresOtp: false,
        tempEmail: null,
        error: null,
      });
    } catch (error: any) {
      set({
        isLoading: false,
        error: error.response?.data?.message || "Password reset failed",
      });
      throw error;
    }
  },

  changePassword: async (request: ChangePasswordRequest) => {
    try {
      set({ isLoading: true, error: null });

      const { token } = get();
      if (!token) {
        throw new Error("No authentication token available");
      }

      //  Exclude frontend-only field
      const { newPasswordConfirmation, ...apiRequest } = request;

      await authApi.authedRequest(
        "/auth/change-password",
        apiRequest, // send only { newPassword }
      );

      set({
        isLoading: false,
        error: null,
      });
    } catch (error: any) {
      set({
        isLoading: false,
        error: error.response?.data?.message || "Password change failed",
      });
      throw error;
    }
  },

  devLogin: async () => {
    if (!__DEV__) {
      throw new Error("Dev login is only available in development mode");
    }

    const previousUserId = get().user?.id;
    if (previousUserId && previousUserId !== DEV_AUTH_USER.id) {
      await get().logout();
    } else if (!previousUserId) {
      await clearStaleAccountData();
    }
    await waitForAccountCleanup();
    activateAccountSession(DEV_AUTH_USER.id);

    set((state) => {
      // Get the selected role from current state, default to SURROGATE
      const selectedRole = (state as any).selectedRole || "SURROGATE";

      const devUser = {
        ...DEV_AUTH_USER,
        role: selectedRole,
      };

      return {
        user: devUser,
        userId: devUser.id,
        token: DEV_AUTH_TOKEN,
        isAuthenticated: true,
        isLoading: false,
        requiresOtp: false,
        error: null,
      };
    });

    await secureSet("auth_token", DEV_AUTH_TOKEN);
  },

  googleLogin: async (googleAuth: GoogleAuth) => {
    try {
      set({ isLoading: true, error: null });

                  const response = await publicPost("/auth/google", {
        idToken: googleAuth.idToken, // Correct field name
        role: googleAuth.role, // Optional, only needed during signup
        referralCode: googleAuth.referralCode || get().referralCode || undefined,
      });

            if (!response) {
        console.error("Google login endpoint returned empty payload");
        throw new Error("Invalid response from Google auth endpoint");
      }

      const { user, accessToken, requiresOtp } = response;
      await clearPendingReferral();
      set({ referralCode: null, referralSource: null } as any);

            if (requiresOtp) {
        set({
          isLoading: false,
          requiresOtp: true,
          tempEmail: user?.email,
          error: null,
        });
        return;
      }

      if (!user) {
        throw new Error("User data missing from Google auth response");
      }

      const previousUserId = get().user?.id;
      if (previousUserId && previousUserId !== user.id) {
        await get().logout();
      } else if (!previousUserId) {
        await clearStaleAccountData();
      }
      await waitForAccountCleanup();
      activateAccountSession(user.id);

      set({
        user,
        userId: user.id || "",
        token: accessToken,
        isAuthenticated: true,
        isLoading: false,
        requiresOtp: false,
        error: null,
        ...((user as any)?.role ? { selectedRole: (user as any).role } : {}),
      } as any);

      if (accessToken && typeof accessToken === "string") {
        await secureSet("auth_token", accessToken);
              }
    } catch (error: any) {
      console.error("Google Login Error details:", {
        message: error.message,
        responseData: error.response?.data,
        responseStatus: error.response?.status,
        responseHeaders: error.response?.headers,
      });
      set({
        isLoading: false,
        error: error.response?.data?.message || "Google login failed",
      });
      throw error;
    }
  },

  appleLogin: async (appleToken: AppleAuth) => {
    try {
      set({ isLoading: true, error: null });

      const response = await publicPost("/auth/apple", {
        idToken: appleToken.identityToken,
        role: appleToken.role,
        referralCode: appleToken.referralCode || get().referralCode || undefined,
      });

            if (!response) {
        throw new Error("Invalid response from Apple auth endpoint");
      }

      const { user, accessToken, requiresOtp } = response;
      await clearPendingReferral();
      set({ referralCode: null, referralSource: null } as any);

            if (requiresOtp) {
        set({
          isLoading: false,
          requiresOtp: true,
          tempEmail: user?.email,
          error: null,
        });
        return;
      }

      if (!user) {
        throw new Error("User data missing from Apple auth response");
      }

      const previousUserId = get().user?.id;
      if (previousUserId && previousUserId !== user.id) {
        await get().logout();
      } else if (!previousUserId) {
        await clearStaleAccountData();
      }
      await waitForAccountCleanup();
      activateAccountSession(user.id);

      set({
        user,
        userId: user.id || "",
        token: accessToken,
        isAuthenticated: true,
        isLoading: false,
        requiresOtp: false,
        error: null,
        ...((user as any)?.role ? { selectedRole: (user as any).role } : {}),
      } as any);

      if (accessToken && typeof accessToken === "string") {
        await secureSet("auth_token", accessToken);
      }
    } catch (error: any) {
      console.error("Apple Login Error details:", {
        message: error.message,
        responseData: error.response?.data,
        responseStatus: error.response?.status,
        responseHeaders: error.response?.headers,
      });
      set({
        isLoading: false,
        error: error.response?.data?.message || "Apple login failed",
      });
      throw error;
    }
  },

  logout: async () => {
    const accountId = get().user?.id || getActiveAccountId();
    // Invalidate every outstanding account-scoped request before clearing
    // stores so late A responses cannot repopulate state after logout.
    invalidateAccountSession();
    disconnectSocket();
    resetBootstrap();
    set({
      user: null,
      userId: "",
      token: null,
      isAuthenticated: false,
      isLoading: false,
      requiresOtp: false,
      tempEmail: null,
      referralSource: null,
      referralCode: null,
      error: null,
      chatUnreadCount: 0,
      selectedRole: null,
      forceLogout: false,
      sessionExpired: false,
    } as any);

    const pushCleanup = (async () => {
      try {
        const pushToken = await secureGet("push_token");
        if (pushToken) await unregisterPushToken(pushToken);
      } catch (error) {
        console.error("Failed to unregister push token:", error);
      } finally {
        await secureDelete("push_token");
      }
    })();

    const cleanup = import("@/services/accountCleanup")
      .then(({ clearAccountState }) => clearAccountState(accountId))
      .catch((error) => {
        console.error("Failed to clear account-scoped state:", error);
      });
    registerAccountCleanup(cleanup);
    // Unregister while the auth token is still present.
    await pushCleanup;
    await Promise.all([secureDelete("auth_token"), cleanup]);
  },

  clearError: () => set({ error: null }),

  setUser: (user) =>
    set((state) => ({
      user: { ...state.user, ...user } as User,
    })),

  setToken: (token: string) => {
    if (token && typeof token === "string") {
      set({ token });
      secureSet("auth_token", token);
    }
  },

  clearTempEmail: () => set({ tempEmail: null }),

  setReferralInfo: (source: string, code?: string) =>
    set({
      referralSource: source,
      referralCode: code || null,
    }),

  clearReferralInfo: () => set({ referralSource: null, referralCode: null }),
});
