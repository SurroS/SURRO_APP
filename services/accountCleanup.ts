import * as Notifications from "expo-notifications";
import { clearGalleryCache } from "@/services/galleryApi";
import Storage from "@/store/middleware/persist";
import { useChatStore } from "@/store/chatStore";
import { useGalleryStore } from "@/store/gallery";
import { useKYCStore } from "@/store/kyc";
import { useNotificationStore } from "@/store/notifications";
import { useNotificationPreferences } from "@/store/notifications/preferencesStore";
import { useParentProfileStore } from "@/store/profile/parent";
import { useProfileStore } from "@/store/profile/surrogate";
import { useSurrogateStore } from "@/store/surrogates";
import { useAgentListStore } from "@/store/agents";
import { useWalletStore } from "@/store/wallet/walletStore";
import { clearCachedConversations } from "@/utils/chatCache";

/** Clear all client-held data that belongs to a signed-in account. */
export async function clearAccountState(userId?: string | null): Promise<void> {
  clearCachedConversations();
  useChatStore.setState({ conversations: [], initialized: false });
  useGalleryStore.setState({
    images: [],
    isLoading: false,
    isUploading: false,
    error: null,
    lastFetched: null,
  });
  useKYCStore.setState({ status: null, isLoading: false, error: null });
  useNotificationStore.setState({
    notifications: [],
    selected: [],
    isLoadingNotifications: false,
  });
  useNotificationPreferences.setState({ preferences: null, loaded: false });
  useParentProfileStore.setState({
    parentProfile: null,
    isLoading: false,
    error: null,
  });
  useProfileStore.setState({
    surrogateProfile: null,
    medicalProfile: null,
    isLoading: false,
    error: null,
    _hydrated: true,
  });
  useSurrogateStore.setState({
    surrogates: [],
    savedIds: new Set<string>(),
    isLoading: false,
    error: null,
  });
  useAgentListStore.setState({ agents: [], isLoading: false, error: null });
  useWalletStore.setState({
    balance: 0,
    currency: "NGN",
    loading: false,
    loadingBalance: false,
    error: null,
    lastUpdatedAt: null,
    transactions: [],
  });

  await clearGalleryCache(userId);
  await Promise.all([
    Storage.removeItem("gallery-storage"),
    Storage.removeItem("profile-storage"),
    Storage.removeItem("parent-profile-storage"),
    Notifications.cancelAllScheduledNotificationsAsync().catch((error) => {
      console.warn("Failed to cancel account notifications:", error);
    }),
    Notifications.dismissAllNotificationsAsync().catch((error) => {
      console.warn("Failed to dismiss account notifications:", error);
    }),
  ]);
}
