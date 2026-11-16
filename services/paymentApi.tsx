import { authenticatedPost } from "./httpClient";

export type PaymentGatewayId = "PAYSTACK" | "STRIPE";

interface PaymentInitPayload {
  amount: number;
  gateway: PaymentGatewayId;
  channel: string;
}

export interface PaymentInitResponse {
  reference: string;
  authorization_url: string;
  access_code?: string;
  channel?: string;
  display_text?: string | null;
  message?: string;
}

export interface VerifyPaymentPayload {
  reference: string;
  gateway: PaymentGatewayId;
}

export interface VerifyPaymentResponse {
  status?: string;
  settlementStatus?: "SETTLED" | "PENDING" | "FAILED" | string;
  reference?: string;
  amount?: number;
  credited?: boolean;
  new_balance?: number;
  message?: string;
  ignored?: boolean;
  [key: string]: unknown;
}

export type PaymentSettlementState = "SETTLED" | "PENDING" | "FAILED";

/**
 * Only an explicit settlement receipt can unlock the success screen. Provider
 * statuses such as Stripe's `succeeded` and message-only responses are not
 * sufficient evidence that the wallet credit has completed.
 */
export function getPaymentSettlementState(
  response: VerifyPaymentResponse,
): PaymentSettlementState {
  const settlementStatus = String(
    response.settlementStatus || "",
  ).toUpperCase();
  const status = String(response.status || "").toUpperCase();

  if (response.credited === true || settlementStatus === "SETTLED") {
    return "SETTLED";
  }
  if (
    settlementStatus === "FAILED" ||
    status === "FAILED" ||
    status === "CANCELLED" ||
    status === "CANCELED"
  ) {
    return "FAILED";
  }
  return "PENDING";
}

export const verifyPayment = async (
  reference: string,
  gateway: PaymentGatewayId,
): Promise<VerifyPaymentResponse> => {
  if (!reference) {
    throw new Error("Payment reference is required");
  }

  const payload: VerifyPaymentPayload = { reference, gateway };
  const response = await authenticatedPost("/payments/verify", payload);
  return response;
};

export const initiatePaymentFrontend = async (
  payload: PaymentInitPayload,
  token?: string | null, // optional, pass from secure storage
): Promise<PaymentInitResponse> => {
  const response = await authenticatedPost("/payments/init", payload);

  return response;
};
