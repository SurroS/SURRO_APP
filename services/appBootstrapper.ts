import { GetAllChat } from "@/services/chatApi";
import { useChatStore } from "@/store/chatStore";
import { useNotificationStore } from "@/store/notifications";
import { useWalletStore } from "@/store/wallet/walletStore";
import {
  activateAccountSession,
  captureAccountSession,
  isAccountSessionCurrent,
  type AccountSessionSnapshot,
} from "@/services/accountSession";

let _bootstrapping: Promise<void> | null = null;
let _bootstrappingSession: AccountSessionSnapshot | null = null;

export async function bootstrapApp() {
  const { useAuthStore } = require("@/store/auth");
  const auth = useAuthStore.getState();
  const user = auth.user;
  if (!auth.isAuthenticated || !user?.id) return;

  activateAccountSession(user.id);
  const session = captureAccountSession();
  if (!session) return;
  if (_bootstrapping && _bootstrappingSession?.generation === session.generation) {
    return _bootstrapping;
  }

  const promises: Promise<void>[] = [];

  // Chat conversations + unread count for tab badge
  promises.push(
    GetAllChat().then((result) => {
      if (isAccountSessionCurrent(session) && Array.isArray(result)) {
        useChatStore.getState().setConversations(result);
        const total = result.reduce((sum, c) => sum + (c.unreadCount ?? 0), 0);
        useAuthStore.getState().setChatUnreadCount(total);
      }
    }).catch(() => {}),
  );

  // Notifications for bell badge
  promises.push(
    useNotificationStore.getState().fetchNotifications().catch(() => {}),
  );

  // Wallet balance
  promises.push(
    useWalletStore
      .getState()
      .fetchWallet()
      .then(() => undefined)
      .catch(() => {}),
  );

  const task = Promise.allSettled(promises).then(() => undefined);
  _bootstrapping = task;
  _bootstrappingSession = session;
  try {
    await task;
  } finally {
    if (_bootstrapping === task) {
      _bootstrapping = null;
      _bootstrappingSession = null;
    }
  }
}

export function resetBootstrap() {
  _bootstrapping = null;
  _bootstrappingSession = null;
}
