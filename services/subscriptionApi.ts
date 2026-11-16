import { authenticatedGet, authenticatedPost } from "./httpClient";
import type {
  SubscriptionPricingResponse,
  SubscriptionPlan,
  SubscriptionStatus,
  ActivateSubscriptionResponse,
} from "@/types/subscription";

const normalizePlan = (p: any): SubscriptionPlan => ({
  ...p,
  features: Array.isArray(p?.features) ? p.features : [],
  regions: Array.isArray(p?.regions)
    ? p.regions
    : p?.region
      ? [p.region]
      : [],
});

export const getSubscriptionPricing = async (): Promise<SubscriptionPricingResponse> => {
  try {
    const r: any = await authenticatedGet<SubscriptionPricingResponse>("/subscriptions/plans");
    const body = r?.data ?? r ?? {};
    return { plans: (body.plans ?? []).map(normalizePlan) };
  } catch { return { plans: [] }; }
};

export const getSubscriptionStatus = async (): Promise<SubscriptionStatus> => {
  try {
    const r: any = await authenticatedGet<SubscriptionStatus>("/subscriptions/active");
    const b = r?.data ?? r ?? {};
    return {
      isSubscribed: !!(b.isSubscribed ?? b.active),
      planId: b.planId ?? b.subscription?.planId,
      planName: b.planName ?? b.subscription?.plan?.name,
      expiresAt: b.expiresAt ?? b.subscription?.expiresAt,
      activatedAt: b.activatedAt ?? b.subscription?.startedAt,
    };
  } catch { return { isSubscribed: false }; }
};

export const activateSubscription = async (planId: string): Promise<ActivateSubscriptionResponse> => {
  try {
    const r: any = await authenticatedPost<ActivateSubscriptionResponse>("/subscriptions/activate", { planId });
    return r?.data ?? r;
  } catch (e: any) {
    const msg = e?.response?.data?.message ?? e?.message;
    throw new Error(Array.isArray(msg) ? msg.join(", ") : msg || "Subscription failed");
  }
};
