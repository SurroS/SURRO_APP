import { authenticatedGet, authenticatedPost, authenticatedPatch, authenticatedDelete } from "./httpClient";

export interface BackendNotification {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  data?: SupportNotificationData | null;
  createdAt: string;
}

export interface SupportNotificationData {
  kind?: string;
  ticketId?: string;
  conversationId?: string | null;
  event?: "staff_reply" | "user_reply" | "resolved" | "closed" | "new_request";
}

export interface NotificationPreferences {
  emailNotification: boolean;
  smsNotification: boolean;
  pushNotification: boolean;
  // Legacy client names (read-tolerant, never sent).
  emailPromotions?: boolean;
  smsPromotions?: boolean;
  pushNotificationPromotions?: boolean;
}

export interface ReminderSettings {
  emailReminder: boolean;
  smsReminder: boolean;
  pushReminder: boolean;
}

export async function registerPushToken(
  token: string,
  platform: "IOS" | "ANDROID",
): Promise<void> {
  await authenticatedPost("/notifications/push-token", { token, platform });
}

export async function unregisterPushToken(token: string): Promise<void> {
  await authenticatedDelete("/notifications/push-token", { data: { token } });
}

export async function getNotifications(): Promise<BackendNotification[]> {
  try {
    return await authenticatedGet("/notifications");
  } catch (error: any) {
    if (error?.status !== 404 && error?.response?.status !== 404) throw error;
    return authenticatedGet("/notification");
  }
}

export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  const res: any = await authenticatedGet("/notifications/preferences/me");
  const raw = res?.data ?? res ?? {};
  // Server DTO: { emailNotification, smsNotification, pushNotification }.
  // Tolerate legacy client names and bare booleans.
  return {
    emailNotification: Boolean(
      raw.emailNotification ?? raw.emailPromotions ?? raw.email ?? true,
    ),
    smsNotification: Boolean(
      raw.smsNotification ?? raw.smsPromotions ?? raw.sms ?? false,
    ),
    pushNotification: Boolean(
      raw.pushNotification ?? raw.pushNotificationPromotions ?? raw.push ?? true,
    ),
  };
}

export async function updateNotificationPreferences(
  prefs: Partial<NotificationPreferences>,
): Promise<NotificationPreferences> {
  // Always send server DTO names; translate legacy keys if callers pass them.
  const payload: Record<string, boolean> = {};
  if (prefs.emailNotification !== undefined) payload.emailNotification = prefs.emailNotification;
  else if (prefs.emailPromotions !== undefined) payload.emailNotification = prefs.emailPromotions;
  if (prefs.smsNotification !== undefined) payload.smsNotification = prefs.smsNotification;
  else if (prefs.smsPromotions !== undefined) payload.smsNotification = prefs.smsPromotions;
  if (prefs.pushNotification !== undefined) payload.pushNotification = prefs.pushNotification;
  else if (prefs.pushNotificationPromotions !== undefined)
    payload.pushNotification = prefs.pushNotificationPromotions;
  const res: any = await authenticatedPatch("/notifications/preferences/me", payload);
  const raw = res?.data ?? res ?? { ...payload };
  return {
    emailNotification: Boolean(raw.emailNotification ?? payload.emailNotification ?? true),
    smsNotification: Boolean(raw.smsNotification ?? payload.smsNotification ?? false),
    pushNotification: Boolean(raw.pushNotification ?? payload.pushNotification ?? true),
  };
}

export async function getReminderSettings(): Promise<ReminderSettings> {
  const res: any = await authenticatedGet("/notifications/reminders/me");
  const raw = res?.data ?? res;
  // Server may return an array (M16); normalize to { emailReminder, smsReminder, pushReminder }.
  if (Array.isArray(raw)) {
    const out: ReminderSettings = { emailReminder: true, smsReminder: true, pushReminder: true };
    for (const item of raw) {
      if (!item || typeof item !== "object") continue;
      const channel = String(item.channel ?? item.type ?? item.name ?? "").toLowerCase();
      const enabled = item.enabled ?? item.value ?? item.isEnabled;
      if (channel.includes("email") && typeof enabled === "boolean") out.emailReminder = enabled;
      else if ((channel.includes("sms") || channel.includes("text")) && typeof enabled === "boolean")
        out.smsReminder = enabled;
      else if (channel.includes("push") && typeof enabled === "boolean") out.pushReminder = enabled;
      else {
        if (typeof item.emailReminder === "boolean") out.emailReminder = item.emailReminder;
        if (typeof item.smsReminder === "boolean") out.smsReminder = item.smsReminder;
        if (typeof item.pushReminder === "boolean") out.pushReminder = item.pushReminder;
      }
    }
    return out;
  }
  const obj = (raw ?? {}) as Record<string, any>;
  return {
    emailReminder: Boolean(obj.emailReminder ?? obj.email ?? true),
    smsReminder: Boolean(obj.smsReminder ?? obj.sms ?? true),
    pushReminder: Boolean(obj.pushReminder ?? obj.push ?? true),
  };
}

export async function updateReminderSettings(
  settings: Partial<ReminderSettings>,
): Promise<ReminderSettings> {
  return authenticatedPatch("/notifications/reminders/me", settings);
}

export async function markNotificationRead(id: string): Promise<void> {
  // PATCH /notifications/:id is not implemented on the server (M16).
  // Try the explicit read sub-resource first, then the legacy path.
  // Throws on failure so callers can distinguish failed saves from success.
  try {
    await authenticatedPatch(`/notifications/${id}/read`, { isRead: true });
    return;
  } catch (firstErr: any) {
    if (firstErr?.response?.status === 404 || firstErr?.status === 404) {
      try {
        await authenticatedPatch(`/notifications/${id}`, { isRead: true });
        return;
      } catch (secondErr: any) {
        if (secondErr?.response?.status !== 404 && secondErr?.status !== 404) {
          throw secondErr;
        }
        try {
          await authenticatedPatch(`/notification/${id}/read`, { isRead: true });
          return;
        } catch (thirdErr: any) {
          if (thirdErr?.response?.status !== 404 && thirdErr?.status !== 404) {
            throw thirdErr;
          }
          await authenticatedPatch(`/notification/${id}`, { isRead: true });
          return;
        }
      }
    }
    throw firstErr;
  }
}

export async function deleteNotification(id: string): Promise<void> {
  try {
    await authenticatedDelete(`/notifications/${id}`);
  } catch (error: any) {
    if (error?.status !== 404 && error?.response?.status !== 404) throw error;
    await authenticatedDelete(`/notification/${id}`);
  }
}
