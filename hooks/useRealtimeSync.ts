import { useEffect } from "react";
import { connectSocket, disconnectSocket } from "@/lib/socket";
import { useAuthStore } from "@/store/auth";
import { Toast } from "toastify-react-native";
import { useChatStore } from "@/store/chatStore";
import { useNotificationStore } from "@/store/notifications";
import { GetAllChat } from "@/services/chatApi";
import {
  captureAccountSession,
  isAccountSessionCurrent,
} from "@/services/accountSession";

/**
 * Keeps the chat list, tab badge and notification bell live while signed in.
 * Screens that need per-conversation updates can listen on getSocket().
 */
export function useRealtimeSync() {
  const token = useAuthStore((s) => s.token);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const userId = useAuthStore((s) => s.user?.id);

  useEffect(() => {
    if (!isAuthenticated || !token || !userId) return;
    const session = captureAccountSession();
    if (!session || session.userId !== userId) return;
    let active = true;
    const socket = connectSocket(token);

    const refreshChats = async () => {
      try {
        const result = await GetAllChat();
        if (
          active &&
          isAccountSessionCurrent(session) &&
          Array.isArray(result)
        ) {
          useChatStore.getState().setConversations(result);
          const total = result.reduce((s, c) => s + (c.unreadCount ?? 0), 0);
          useAuthStore.getState().setChatUnreadCount(total);
        }
      } catch {
        // best-effort; next event or focus refresh recovers
      }
    };
    const refreshNotifications = () => {
      useNotificationStore.getState().fetchNotifications().catch(() => {});
    };

    socket.on("inbox_update", refreshChats);
    socket.on("notification", refreshNotifications);
    const onAccountStatus = (payload: { suspended?: boolean; reason?: string }) => {
      if (!active || !isAccountSessionCurrent(session)) return;
      if (!payload?.suspended) return;
      useAuthStore.getState().logout();
      Toast.show({
        text1: "Account suspended",
        text2: payload.reason
          ? `Reason: ${payload.reason}`
          : "Contact support for help.",
        type: "customError" as any,
      });
    };
    socket.on("account_status", onAccountStatus);
    return () => {
      socket.off("inbox_update", refreshChats);
      socket.off("notification", refreshNotifications);
      socket.off("account_status", onAccountStatus);
      active = false;
      disconnectSocket();
    };
  }, [isAuthenticated, token, userId]);
}
