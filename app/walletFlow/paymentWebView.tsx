import React, { useState, useRef, useEffect } from "react";
import { StyleSheet, ActivityIndicator } from "react-native";
import { WebView } from "react-native-webview";
import { useLocalSearchParams, useRouter } from "expo-router";
import { YStack, Text } from "tamagui";
import colors from "@/hooks/colors";
import { PaymentMode } from "@/types/payment";
import {
  getPaymentSettlementState,
  verifyPayment,
  type PaymentGatewayId,
} from "@/services/paymentApi";
import {
  clearPaymentSession,
  isAllowedCallbackUrl,
  loadPaymentSession,
  type PaymentSession,
} from "@/services/paymentSession";
import { SafeAreaView } from "react-native-safe-area-context";
import { useWalletStore } from "@/store/wallet/walletStore";

export default function PaymentWebViewScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<Record<string, string>>();

  const paymentUrl = params.paymentUrl;
  const mode = params.mode as PaymentMode;
  const reference = params.reference;
  const routeGateway: PaymentGatewayId =
    params.gateway?.toUpperCase() === "STRIPE" ? "STRIPE" : "PAYSTACK";

  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [session, setSession] = useState<PaymentSession | null>(null);
  const verifiedRef = useRef(false);

  // Restore the initiated transaction (gateway + reference) persisted by the
  // payment entry screen. Verification must target this session, not whatever
  // reference the webview happens to navigate to.
  useEffect(() => {
    let active = true;
    loadPaymentSession().then((stored) => {
      if (active && stored) setSession(stored);
    });
    return () => {
      active = false;
    };
  }, []);

  const sessionMatchesRoute = session?.reference === reference;
  const expectedReference = sessionMatchesRoute ? session.reference : reference;
  const activeGateway = sessionMatchesRoute ? session.gateway : routeGateway;

  const showPending = () => {
    router.replace({
      pathname: "/walletFlow/paymentPending",
      params: {
        reference: expectedReference ?? "",
        gateway: activeGateway,
      },
    });
  };

  if (!paymentUrl) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.errorText}>No payment URL provided.</Text>
      </SafeAreaView>
    );
  }

  const handleNavChange = (navState: any) => {
    const { url } = navState;
    if (!url || verifiedRef.current) return;

    const callbackFailed =
      /payment-failure|[?&](?:status|status_message)=(?:failed|failure|cancelled|canceled)(?:&|$)/i.test(
        url,
      );
    if (callbackFailed && isAllowedCallbackUrl(url)) {
      verifiedRef.current = true;
      void clearPaymentSession();
      router.replace("/walletFlow/paymentFailed");
      return;
    }

    const refMatch = url.match(/[?&]reference=([^&#]+)/);

    if (refMatch) {
      // Reject callbacks from origins we do not control.
      if (!isAllowedCallbackUrl(url)) {
        console.warn(
          "[PaymentWebView] Ignoring callback from untrusted origin:",
          url,
        );
        return;
      }

      let extractedRef: string;
      try {
        extractedRef = decodeURIComponent(refMatch[1]);
      } catch {
        console.warn("[PaymentWebView] Ignoring malformed callback reference");
        return;
      }

      if (!expectedReference) {
        console.warn(
          "[PaymentWebView] No initiated reference to verify against",
        );
        return;
      }

      // A callback may only complete the payment it was initiated for.
      if (extractedRef !== expectedReference) {
        console.warn(
          "[PaymentWebView] Callback reference does not match initiated payment",
        );
        return;
      }

      verifiedRef.current = true;
      setVerifying(true);

      verifyPayment(expectedReference, activeGateway)
        .then(async (response) => {
          const settlement = getPaymentSettlementState(response);
          if (settlement === "FAILED") {
            await clearPaymentSession();
            router.replace("/walletFlow/paymentFailed");
            return;
          }

          if (settlement !== "SETTLED") {
            await clearPaymentSession();
            showPending();
            return;
          }

          // Refresh authoritative wallet state before presenting success.
          const walletRefreshed = await useWalletStore.getState().fetchWallet();
          await clearPaymentSession();
          if (walletRefreshed) {
            router.replace("/walletFlow/paymentSuccess");
          } else {
            showPending();
          }
        })
        .catch(async (err) => {
          console.error(
            "[PaymentWebView] Verification failed:",
            err?.message || err,
          );
          // A network/API error is ambiguous: the provider may have settled
          // while the response was lost. Do not report it as a failed payment.
          await clearPaymentSession();
          showPending();
        })
        .finally(() => setVerifying(false));
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <YStack padding="$4" paddingBottom="$2">
        <Text style={styles.header}>
          {activeGateway.toUpperCase()} - {mode?.toUpperCase() ?? "N/A"}
        </Text>
      </YStack>

      <WebView
        source={{ uri: paymentUrl }}
        originWhitelist={["*"]}
        javaScriptEnabled
        domStorageEnabled
        startInLoadingState
        onLoadStart={() => !verifying && setLoading(true)}
        onLoadEnd={() => !verifying && setLoading(false)}
        onNavigationStateChange={handleNavChange}
        style={styles.webview}
      />

      {(loading || verifying) && (
        <YStack style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>
            {verifying ? "Verifying payment..." : "Processing payment..."}
          </Text>
        </YStack>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
  webview: { flex: 1 },
  header: { fontSize: 18, fontWeight: "700", color: colors.primary },
  loadingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(255,255,255,0.7)",
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: colors.primary,
    fontWeight: "600",
  },
  errorText: { textAlign: "center", color: "red", marginTop: 40, fontSize: 16 },
});
