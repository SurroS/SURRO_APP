import { getActiveAccountId } from "@/services/accountSession";

type ChatCache = Record<string, string>;

let conversationCache: ChatCache = {};

const cacheKey = (otherUserId: string, accountId = getActiveAccountId()) =>
  accountId ? `${accountId}:${otherUserId}` : null;

export function getCachedConversation(otherUserId: string) {
  const key = cacheKey(otherUserId);
  return key && conversationCache[key]
    ? { conversationId: conversationCache[key] }
    : null;
}

export function setCachedConversation(otherUserId: string, conversationId: string) {
  const key = cacheKey(otherUserId);
  if (key) conversationCache[key] = conversationId;
}

export function clearCachedConversations() {
  conversationCache = {};
}
