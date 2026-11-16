import { authenticatedGet, authenticatedPost, authenticatedPatch } from "./httpClient";
import { explainAxiosError } from "@/utils/apiErrorHandler";
import type {
  Conversation,
  Message,
  CreateConversationRequest,
  SendMessageRequest,
} from "@/types/chat";

/**
 * Create a conversation with another user
 * Server contract (docs/BACKEND_CHAT_REFERENCE.md): POST /chat/conversation { otherUserId }
 */
export async function createConversation(
  otherUserId: string,
): Promise<Conversation> {
  try {
    const body: CreateConversationRequest = { otherUserId };

    const res = await authenticatedPost("/chat/conversation", body);
    return normalizeConversation((res as any)?.data ?? res);
  } catch (err) {
    const info = explainAxiosError(err);
    console.error("Create conversation failed:", info);
    throw info;
  }
}

/**
 * Fetch messages for a conversation with pagination
 */
export async function fetchMessages(
  conversationId: string,
  take = 50,
  skip = 0,
): Promise<Message[]> {
  try {
    const res = await authenticatedGet(`/chat/messages/${conversationId}`, {
      params: { take, skip },
    });
    if (Array.isArray(res)) return res as Message[];
    const data = (res as any)?.data;
    if (Array.isArray(data)) return data as Message[];
    if (Array.isArray(data?.messages)) return data.messages as Message[];
    if (Array.isArray((res as any)?.messages)) return (res as any).messages as Message[];
    return [];
  } catch (err) {
    const info = explainAxiosError(err);
    console.error(" Fetch messages failed:", info);
    throw info;
  }
}

/**
 * Fetch all conversations for the current user
 * Server returns an array (docs/BACKEND_CHAT_REFERENCE.md §2).
 * Accepts bare array, { data: [...] }, or { data: { conversations: [...] } }.
 */
export async function GetAllChat(): Promise<Conversation[]> {
  try {
    const res = await authenticatedGet("/chat");

    const list = Array.isArray(res)
      ? res
      : Array.isArray((res as any)?.data)
        ? (res as any).data
        : Array.isArray((res as any)?.data?.conversations)
          ? (res as any).data.conversations
          : [];
    return list.map(normalizeConversation);
  } catch (error) {
    const info = explainAxiosError(error);
    console.error(" Failed to fetch chat library", info);
    throw info;
  }
}

/**
 * Normalize server conversation shapes into one Conversation type (M09).
 * - create returns a single object; list returns an array of the same shape
 * - keeps both `participants[]` (server) and legacy singular `participant`
 * - maps lastMessage sender object -> senderId string
 */
export function normalizeConversation(raw: any): Conversation {
  const last = raw?.lastMessage ?? raw?.last_message ?? null;
  let senderId: string | undefined;
  if (last) {
    if (typeof last.senderId === "string") senderId = last.senderId;
    else if (typeof last.sender === "string") senderId = last.sender;
    else if (last.sender?.id) senderId = String(last.sender.id);
    else if (typeof last.senderId === "number") senderId = String(last.senderId);
  }
  const normalizedLastMessage =
    last == null
      ? undefined
      : {
          content: String(last.content ?? last.text ?? last.message ?? ""),
          createdAt: String(
            last.createdAt ?? last.created_at ?? new Date().toISOString(),
          ),
          senderId: senderId ?? "",
        };

  return {
    id: String(raw?.id ?? raw?.conversationId ?? ""),
    participant: raw?.participant,
    participants: Array.isArray(raw?.participants) ? raw.participants : undefined,
    lastMessage: normalizedLastMessage,
    unreadCount: Number(raw?.unreadCount ?? raw?.unread_count ?? 0) || 0,
  } as Conversation;
}

/**
 * Mark messages as read
 */
export async function markMessagesAsRead(messageIds: string[]) {
  try {
    await authenticatedPatch("/chat/messages/read", { messageIds });
  } catch (err) {
    const info = explainAxiosError(err);
    console.warn("Mark as read failed (non-fatal):", info);
  }
}

export async function sendMessage(
  conversationId: string,
  content: string,
  attachmentUrl?: string,
): Promise<Message> {
  try {
    const body: SendMessageRequest = { conversationId, content, attachmentUrl };

    const res = await authenticatedPost("/chat/message", body);
    return res as Message;
  } catch (err) {
    const info = explainAxiosError(err);
    console.error(" Send message failed:", info);
    throw info;
  }
}
