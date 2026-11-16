import React from "react";
import { StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Button, Text, YStack } from "tamagui";
import colors from "@/hooks/colors";

interface PaymentStatusScreenProps {
  onDone: () => void;
}

export default function PaymentStatusScreen({
  onDone,
}: PaymentStatusScreenProps) {
  return (
    <SafeAreaView style={styles.container}>
      <YStack flex={1} alignItems="center" justifyContent="center" padding={24}>
        <YStack style={styles.iconContainer}>
          <Ionicons name="checkmark" size={40} color={colors.white} />
        </YStack>
        <Text style={styles.title}>Payment Settled</Text>
        <Text style={styles.message}>
          Your payment is confirmed and your wallet has been refreshed.
        </Text>
        <Button style={styles.button} onPress={onDone}>
          <Text style={styles.buttonText}>Continue to wallet</Text>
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
    backgroundColor: colors.SUCCESS_GREEN,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 30,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.headerText,
    marginBottom: 10,
  },
  message: {
    fontSize: 16,
    lineHeight: 24,
    color: colors.secondaryGray,
    textAlign: "center",
    marginBottom: 30,
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  buttonText: { color: colors.white, fontWeight: "700", fontSize: 16 },
});
