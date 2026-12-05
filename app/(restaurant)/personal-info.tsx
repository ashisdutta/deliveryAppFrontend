import { Ionicons } from "@expo/vector-icons";
import axios from "axios";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import ProfileHeader from "../../src/components/ProfileHeader";
import UserInfo from "../../src/components/UserInfo";

interface OwnerUser {
  id: string;
  name: string | null;
  phone: string;
  role: string;
}

export default function OwnerPersonalInfoScreen() {
  const router = useRouter();

  const [user, setUser] = useState<OwnerUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editName, setEditName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const API_URL = process.env.EXPO_PUBLIC_API_URL;

  const fetchProfile = React.useCallback(async () => {
    try {
      setLoading(true);
      const token = await SecureStore.getItemAsync("auth_token");
      if (!token) {
        router.replace("/(auth)/login");
        return;
      }

      const response = await axios.get<OwnerUser>(`${API_URL}/user/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data && response.data.id) {
        setUser(response.data);
      }
    } catch (err: any) {
      console.error("Failed to load profile:", err);
      if (err?.response?.status === 401) {
        await SecureStore.deleteItemAsync("auth_token");
        router.replace("/(auth)/login");
        return;
      }
      Alert.alert("Error", "Could not load profile data.");
    } finally {
      setLoading(false);
    }
  }, [API_URL, router]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleOpenEdit = () => {
    setEditName(user?.name ?? "");
    setError(null);
    setModalVisible(true);
  };

  const handleSaveName = async () => {
    if (editName.trim().length < 2) {
      setError("Name must be at least 2 characters.");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      const token = await SecureStore.getItemAsync("auth_token");
      if (!token) {
        router.replace("/(auth)/login");
        return;
      }

      const response = await axios.put(
        `${API_URL}/user/update`,
        { name: editName.trim() },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.status === 200) {
        setUser((prev) =>
          prev ? { ...prev, name: editName.trim() } : prev
        );
        setModalVisible(false);
        Alert.alert("Success", "Owner name updated successfully!");
      }
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to update profile.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <ActivityIndicator size="large" color="#FF863B" />
      </View>
    );
  }

  const roleDisplay = user?.role?.replace(/_/g, " ") || "Merchant";

  return (
    <SafeAreaView style={{ flex: 1 }} className="flex-1 bg-gray-50" edges={["top"]}>
      <ProfileHeader
        title="Personal Info"
        rightElement={
          <TouchableOpacity onPress={handleOpenEdit}>
            <Text className="text-primary font-bold tracking-wider text-sm uppercase">
              Edit
            </Text>
          </TouchableOpacity>
        }
      />

      <ScrollView className="pt-4" showsVerticalScrollIndicator={false}>
        <UserInfo name={user?.name || "Owner Name"} bio={roleDisplay} />

        <View className="bg-white rounded-3xl mx-4 p-6 mt-4 shadow-sm border border-gray-100">
          <View className="flex-row items-center mb-6">
            <View className="w-12 h-12 rounded-full bg-primary/10 items-center justify-center mr-4">
              <Ionicons name="person" size={20} color="#FF863B" />
            </View>
            <View>
              <Text className="text-xs font-bold text-text-muted mb-1 uppercase tracking-[0.18em]">
                Full Name
              </Text>
              <Text className="text-base font-bold text-text">
                {user?.name || "Not provided"}
              </Text>
            </View>
          </View>

          <View className="flex-row items-center">
            <View className="w-12 h-12 rounded-full bg-primary/10 items-center justify-center mr-4">
              <Ionicons name="call" size={20} color="#FF863B" />
            </View>
            <View>
              <Text className="text-xs font-bold text-text-muted mb-1 uppercase tracking-[0.18em]">
                Phone Number
              </Text>
              <Text className="text-base font-bold text-text">
                {user?.phone ? `+91 ${user.phone}` : "No phone available"}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => {
          if (!submitting) setModalVisible(false);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1 justify-end bg-black/40"
        >
          <View className="bg-white rounded-t-[36px] p-6 shadow-xl space-y-5">
            <View className="flex-row justify-between items-center mb-2">
              <Text className="text-xl font-bold text-text">Edit Owner Name</Text>
              <TouchableOpacity
                disabled={submitting}
                onPress={() => setModalVisible(false)}
                className="w-8 h-8 rounded-full bg-gray-100 items-center justify-center"
              >
                <Ionicons name="close" size={20} color="#4B5563" />
              </TouchableOpacity>
            </View>

            {error && (
              <View className="bg-red-50 border border-red-100 rounded-2xl p-4 flex-row items-center gap-3">
                <Ionicons name="alert-circle" size={20} color="#EF4444" />
                <Text className="text-red-700 font-semibold text-sm flex-1">
                  {error}
                </Text>
              </View>
            )}

            <View>
              <Text className="text-xs font-bold text-text-muted mb-2 uppercase tracking-wider">
                Full Name
              </Text>
              <TextInput
                value={editName}
                onChangeText={setEditName}
                editable={!submitting}
                placeholder="Enter your name"
                className="bg-gray-50 border border-gray-200 rounded-2xl p-4 text-base font-semibold text-text"
              />
            </View>

            <View className="pt-4 flex-row gap-4">
              <TouchableOpacity
                disabled={submitting}
                onPress={() => setModalVisible(false)}
                className="flex-1 bg-gray-100 p-4 rounded-2xl items-center justify-center"
              >
                <Text className="text-text-muted font-bold text-base">Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                disabled={submitting}
                onPress={handleSaveName}
                className="flex-1 bg-primary p-4 rounded-2xl items-center justify-center shadow-sm"
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text className="text-white font-bold text-base">Save Changes</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}
