import React, { useState } from "react";
import { ActivityIndicator, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Button, Text, YStack } from "tamagui";
import { useLocalSearchParams, useRouter } from "expo-router";
import colors from "@/hooks/colors";
import {
  getPaymentSettlementState,
  verifyPayment,
  type PaymentGatewayId,
} from "@/services/paymentApi";
import { useWalletStore } from "@/store/wallet/walletStore";

export default function PaymentPendingScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<Record<string, string>>();
  const reference = params.reference;
  const gateway: PaymentGatewayId =
    params.gateway?.toUpperCase() === "STRIPE" ? "STRIPE" : "PAYSTACK";
  const fetchWallet = useWalletStore((state) => state.fetchWallet);
  const [checking, setChecking] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const checkStatus = async () => {
    if (!reference) {
      setStatusMessage(
        "Payment reference is unavailable. Refresh your wallet later.",
      );
      return;
    }

    setChecking(true);
    setStatusMessage(null);
    try {
      const receipt = await verifyPayment(reference, gateway);
      const settlement = getPaymentSettlementState(receipt);

      if (settlement === "FAILED") {
        router.replace("/walletFlow/paymentFailed");
        return;
      }
      if (settlement === "SETTLED") {
        const refreshed = await fetchWallet();
        if (refreshed) {
          router.replace("/walletFlow/paymentSuccess");
          return;
        }
        setStatusMessage(
          "Payment is confirmed, but the wallet could not be refreshed. Check again shortly.",
        );
        return;
      }

      await fetchWallet();
      setStatusMessage(
        "The payment is still being confirmed. You can check again shortly; avoid making another payment in the meantime.",
      );
    } catch {
      setStatusMessage(
        "We still can’t confirm the payment. It may be processing; avoid paying again and check back shortly.",
      );
    } finally {
      setChecking(false);
    }
  };

  const returnToWallet = async () => {
    await fetchWallet();
    router.replace("/walletFlow");
  };

  return (
    <SafeAreaView style={styles.container}>
      <YStack flex={1} alignItems="center" justifyContent="center" padding={24}>
        <YStack style={styles.iconContainer}>
          <Ionicons name="time-outline" size={40} color={colors.white} />
        </YStack>
        <Text style={styles.title}>Payment confirmation pending</Text>
        <Text style={styles.message}>
          We couldn’t confirm that your wallet was credited yet. The payment
          provider may still be processing it. Avoid making another payment
          until this one is clear.
        </Text>
        {statusMessage && (
          <Text style={styles.statusMessage}>{statusMessage}</Text>
        )}
        {reference && (
          <Text style={styles.reference}>Reference: {reference}</Text>
        )}
        <Button
          style={styles.button}
          onPress={checkStatus}
          disabled={checking || !reference}
        >
          {checking ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.buttonText}>Check payment status</Text>
          )}
        </Button>
        <Button
          style={styles.secondaryButton}
          onPress={returnToWallet}
          disabled={checking}
        >
          <Text style={styles.buttonText}>Refresh wallet and return</Text>
        </Button>
      </YStack>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.warning,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 30,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.headerText,
    textAlign: "center",
    marginBottom: 10,
  },
  message: {
    fontSize: 16,
    lineHeight: 24,
    color: colors.secondaryGray,
    textAlign: "center",
    marginBottom: 20,
  },
  statusMessage: {
    fontSize: 14,
    color: colors.secondaryGray,
    textAlign: "center",
    marginBottom: 16,
  },
  reference: {
    fontSize: 12,
    color: colors.secondaryGray,
    textAlign: "center",
    marginBottom: 16,
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 12,
    marginBottom: 12,
  },
  secondaryButton: {
    backgroundColor: colors.HEADER_ICON_GRAY,
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  buttonText: { color: colors.white, fontWeight: "700", fontSize: 16 },
});
