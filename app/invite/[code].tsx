import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { normalizeReferralCode, storePendingReferral } from "@/lib/referral";
import { useAuthStore } from "@/store/auth";

export default function InviteDeepLinkScreen() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const router = useRouter();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const setReferralInfo = useAuthStore((s) => s.setReferralInfo);

  useEffect(() => {
    const normalized = normalizeReferralCode(code);

    if (isAuthenticated) {
      router.replace("/(tabs)/home");
      return;
    }

    if (normalized) {
      setReferralInfo("link", normalized);
      storePendingReferral(normalized).catch(() => undefined);
    }
    router.replace("/(auth)/signup");
  }, [code, isAuthenticated, router, setReferralInfo]);

  return (
    <View style={styles.container}>
      <ActivityIndicator />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
