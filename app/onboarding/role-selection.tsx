import { useAuth } from "@/hooks/useAuth";
import { User } from "@tamagui/lucide-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet } from "react-native";
import { Button, Image, Text, XStack, YStack } from "tamagui";
import colors from "@/hooks/colors";

const ROLE_ITEMS = [
  {
    key: "SURROGATE",
    label: "Surrogate",
    image: require("../../assets/images/surrogate-icon.png"),
  },
  {
    key: "INTENDED_PARENT",
    label: "Intending parent",
    image: require("../../assets/images/parent-icon.png"),
  },
  {
    key: "AGENT",
    label: "Agent",
    image: require("../../assets/images/agent-icon.png"),
  },
] as const;

type RoleKey = (typeof ROLE_ITEMS)[number]["key"];

export default function RoleSelection() {
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState<RoleKey | null>(null);
  const { setUser, setSelectedRole: setAuthSelectedRole, user } = useAuth();

  const onNext = () => {
    if (!selectedRole) return;

    // Onboarding choice only (M28). Never overwrite an authenticated account's role.
    setAuthSelectedRole(selectedRole);

    // Create a temporary user object with the selected role (pre-auth only).
    if (!user?.id) {
      setUser({
        id: "",
        email: "",
        name: "",
        role: selectedRole,
        isVerified: false,
      });
    }
    router.push("/(auth)/signup");
  };

  return (
    <YStack flex={1} padding="$4" marginTop="$5" backgroundColor="#FFFFFF">
      {/* Header */}
      <Text
        fontSize={22}
        marginTop={20}
        fontWeight="800"
        textAlign="center"
        color="$color.text"
      >
        Which of the following roles best describes you?
      </Text>

      {/* Roles container */}
      <YStack width="100%" alignSelf="center" gap="$4" marginTop="$4">
        {ROLE_ITEMS.map((item) => (
          <Pressable
            key={item.key}
            onPress={() => setSelectedRole(item.key)}
            style={styles.pressable}
            android_ripple={{ color: "rgba(0,0,0,0.04)" }}
          >
            <XStack
              width="100%"
              minHeight={40}
              borderRadius={8}
              style={styles.card}
              alignItems="center"
              justifyContent="space-between"
            >
              <XStack alignItems="center" gap={8} style={{ flex: 1 }}>
                <Image source={item.image} width={25} height={25} />
                <Text
                  fontSize={16}
                  fontWeight="500"
                  color="#111111"
                  style={{ flexShrink: 1 }}
                >
                  {item.label}
                </Text>
              </XStack>

              <YStack
                width={18}
                height={18}
                borderRadius={9}
                justifyContent="center"
                alignItems="center"
                borderWidth={2}
                borderColor={
                  selectedRole === item.key ? colors.primary : "#CFCFCF"
                }
                backgroundColor="#FFFFFF"
              >
                {selectedRole === item.key && (
                  <YStack
                    width={8}
                    height={8}
                    borderRadius={4}
                    backgroundColor={colors.primary}
                  />
                )}
              </YStack>
            </XStack>
          </Pressable>
        ))}
      </YStack>

      {/* Next button */}
      <Button
        width="100%"
        height={55}
        borderRadius={8}
        alignSelf="center"
        marginTop="$5"
        onPress={onNext}
        disabled={!selectedRole}
        backgroundColor={selectedRole ? "$primary" : "#EDEDEC"}
      >
        <Text
          fontSize={16}
          fontWeight="600"
          color={selectedRole ? colors.white : "#9E9E9E"}
        >
          Next
        </Text>
      </Button>
    </YStack>
  );
}

const styles = StyleSheet.create({
  pressable: {
    width: "100%",
  },
  card: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E9E9E9",
  },
});
