import { useColorScheme } from "@/hooks/useColorScheme";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { TamaguiProvider } from "tamagui";
import ToastManager from "toastify-react-native";
import config from "@/tamagui.config";
import toastConfig from "@/components/toastConfig";
import ErrorBoundary from "@/components/ErrorBoundary";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useEffect } from "react";
import { Platform } from "react-native";
import { initSystemNotifications } from "@/store/notifications/notificationService";
import { checkInactivity } from "@/store/notifications/inactivityService";
import { useAppActivity } from "@/hooks/useAppActivity";
import { useNotificationPreferences } from "@/store/notifications/preferencesStore";
import { useAuthStore } from "@/store/auth";
import { getAllCountries } from "@/utils/countries";
import { bootstrapApp } from "@/services/appBootstrapper";
import SessionGate from "@/components/SessionGate";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import { activateAccountSession } from "@/services/accountSession";
import { getPendingReferral } from "@/lib/referral";

export default function RootLayout() {
  useAppActivity();
  usePushNotifications();
  useRealtimeSync();
  const loadNotificationPrefs = useNotificationPreferences((s) => s.load);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const userId = useAuthStore((s) => s.user?.id);
  const setReferralInfo = useAuthStore((s) => s.setReferralInfo);

  useEffect(() => {
    if (isAuthenticated || useAuthStore.getState().referralCode) return;
    getPendingReferral()
      .then((code) => {
        if (code) setReferralInfo("link", code);
      })
      .catch(() => undefined);
  }, [isAuthenticated, setReferralInfo]);

  useEffect(() => {
    initSystemNotifications();
    checkInactivity();
    getAllCountries(); // preload countries cache for filter modal
    if (isAuthenticated && userId) {
      activateAccountSession(userId);
      loadNotificationPrefs();
      bootstrapApp();
    }

    if (Platform.OS === "android") {
      try {
        const NavigationBar = require("expo-navigation-bar");
        NavigationBar.setButtonStyleAsync("dark");
      } catch (_) { console.warn("Failed to set nav bar style"); }
    }
  }, [isAuthenticated, userId, loadNotificationPrefs, initSystemNotifications, checkInactivity, getAllCountries]);

  const colorScheme = useColorScheme();
  const [loaded] = useFonts({
    SpaceMono: require("../assets/fonts/SpaceMono-Regular.ttf"),
  });

  if (!loaded) {
    return <StatusBar style="auto" />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
        <TamaguiProvider
          config={config}
          defaultTheme={colorScheme === "dark" ? "dark" : "light"}
        >
          <ErrorBoundary>
            <SessionGate>
              <Stack screenOptions={{ headerShown: false }} />
            </SessionGate>
          </ErrorBoundary>
          <StatusBar style="auto" />
          <ToastManager
            config={toastConfig}
            position="top"
            animationStyle="slide"
            isRTL={true}
          />
        </TamaguiProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
