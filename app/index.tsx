import axios from "axios";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import PrimaryButton from "../src/components/PrimaryButton";

const API_URL = process.env.EXPO_PUBLIC_API_URL;

export default function LandingScreen() {
  const router = useRouter();
  const [isCheckingSession, setIsCheckingSession] = useState(true);

  useEffect(() => {
    const checkUserSession = async () => {
      try {
        const token = await SecureStore.getItemAsync("auth_token");

        if (!token) {
          return;
        }

        if (!API_URL) {
          router.replace("/(customer)/menu");
          return;
        }

        const response = await axios.get<{
          id: string;
          role: string;
          isProfileComplete: boolean;
        }>(`${API_URL}/user/me`, {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 5000,
        });

        const user = response.data;
        if (user.role === "RESTAURANT_OWNER" || user.role === "SUPER_ADMIN") {
          router.replace("/(restaurant)/select-restaurant");
          return;
        }

        if (!user.isProfileComplete) {
          router.replace({
            pathname: "/(auth)/onboarding",
            params: { token },
          });
          return;
        }

        router.replace("/(customer)/menu");
        return;
      } catch (error: any) {
        const status = error?.response?.status;
        if (status === 401 || status === 404) {
          await SecureStore.deleteItemAsync("auth_token");
        } else {
          console.error("Error validating device session:", error);
        }
      } finally {
        setIsCheckingSession(false);
      }
    };

    checkUserSession();
  }, [router]);

  if (isCheckingSession) {
    return (
      <View className="flex-1 bg-bg items-center justify-center">
        <ActivityIndicator size="large" color="#FF863B" />
      </View>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1 }} className="flex-1 bg-bg">
      <View style={{ flex: 1 }} className="flex-1 px-6 py-8 justify-between">
        <View className="mt-10">
          <Text className="text-4xl font-extrabold text-text mb-4">
            Discover great food near you.
          </Text>
          <Text className="text-base leading-7 text-text-muted">
            Browse restaurants, pick your favorites, and checkout in seconds.
          </Text>
        </View>

        <View className="space-y-4 mb-8">
          <PrimaryButton
            title="Login to continue"
            onPress={() => router.push("/(auth)/login")}
          />
          <TouchableOpacity
            onPress={() => router.push("/(customer)/menu")}
            className="h-14 rounded-3xl items-center justify-center bg-gray-100 mt-4"
          >
            <Text className="text-base font-bold text-text">Continue as guest</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}
