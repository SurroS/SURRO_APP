import { create } from "zustand";
import { getNotificationPreferences } from "@/services/notificationApi";
import { NotificationPreferences } from "@/services/notificationApi";
import {
  captureAccountSession,
  isAccountSessionCurrent,
} from "@/services/accountSession";

interface NotificationPreferencesState {
  preferences: NotificationPreferences | null;
  loaded: boolean;
  load: () => Promise<void>;
}

export const useNotificationPreferences = create<NotificationPreferencesState>((set) => ({
  preferences: null,
  loaded: false,
  load: async () => {
    const session = captureAccountSession();
    if (!session) return;
    try {
      const prefs = await getNotificationPreferences();
      if (!isAccountSessionCurrent(session)) return;
      set({ preferences: prefs, loaded: true });
    } catch {
      if (isAccountSessionCurrent(session)) set({ loaded: true });
    }
  },
}));
