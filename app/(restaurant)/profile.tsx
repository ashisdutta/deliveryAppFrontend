import axios from "axios";
import { useFocusEffect, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useCallback, useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import MenuItem from "../../src/components/MenuItem";
import ProfileHeader from "../../src/components/ProfileHeader";
import UserInfo from "../../src/components/UserInfo";

const API_URL = process.env.EXPO_PUBLIC_API_URL;

export default function OwnerProfileScreen() {
  const router = useRouter();
  const [ownerName, setOwnerName] = useState<string>("Restaurant Owner");
  const [ownerBio, setOwnerBio] = useState<string>("Restaurant Owner");

  useFocusEffect(
    useCallback(() => {
      const fetchOwner = async () => {
        try {
          const token = await SecureStore.getItemAsync("auth_token");
          if (!token || !API_URL) return;

          const res = await axios.get<{
            name: string | null;
            phone: string;
            role: string;
          }>(`${API_URL}/user/me`, {
            headers: { Authorization: `Bearer ${token}` },
          });

          if (res.data) {
            setOwnerName(res.data.name || "Restaurant Owner");
            setOwnerBio(
              res.data.phone
                ? `+91 ${res.data.phone}`
                : res.data.role?.replace(/_/g, " ") || "Restaurant Owner"
            );
          }
        } catch (error: any) {
          if (error?.response?.status === 401) {
            await SecureStore.deleteItemAsync("auth_token");
            router.replace("/(auth)/login");
          }
        }
      };

      fetchOwner();
    }, [router])
  );

  const handleLogout = async () => {
    try {
      await SecureStore.deleteItemAsync("auth_token");
      router.replace("/(auth)/login");
    } catch {
      Alert.alert("Error", "Failed to log out");
    }
  };

  return (
    <SafeAreaView style={{ flex: 1 }} className="flex-1 bg-gray-50" edges={["top"]}>
      <ProfileHeader title="Owner Profile" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40, paddingTop: 16 }}
      >
        <UserInfo name={ownerName} bio={ownerBio} />

        {/* Group 1: Account & Business */}
        <View className="bg-white rounded-3xl mx-4 py-2 mb-4 shadow-sm border border-gray-100">
          <MenuItem
            iconName="person-outline"
            title="Personal Info"
            onPress={() => router.push("/(restaurant)/personal-info")}
          />
          <MenuItem
            iconName="business-outline"
            title="My Restaurants"
            onPress={() => router.replace("/(restaurant)/select-restaurant")}
            iconColor="#A753F3"
          />
        </View>

        {/* Group 2: Logout */}
        <View className="bg-white rounded-3xl mx-4 py-2 mb-4 shadow-sm border border-gray-100">
          <MenuItem
            iconName="log-out-outline"
            title="Log Out"
            onPress={handleLogout}
            iconColor="#FF4B4B"
            textColor="#FF4B4B"
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
