import React from "react";
import { useRouter } from "expo-router";
import PaymentStatusScreen from "@/components/wallet/PaymentStatus";

export default function PaymentSuccessScreen() {
  const router = useRouter();
  return <PaymentStatusScreen onDone={() => router.replace("/walletFlow")} />;
}
