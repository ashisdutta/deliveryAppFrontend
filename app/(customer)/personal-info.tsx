import { Ionicons } from "@expo/vector-icons";
import axios from "axios";
import { useLocalSearchParams, useRouter } from "expo-router";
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

interface PersonalInfoParams {
  id: string;
  name: string;
  phone: string;
  role: string;
}

const baseUrl = process.env.EXPO_PUBLIC_API_URL;

export default function PersonalInfoScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<Partial<PersonalInfoParams>>();

  const [name, setName] = useState(params.name || "");
  const [phone, setPhone] = useState(params.phone || "");
  const [role, setRole] = useState(params.role || "CUSTOMER");

  const [modalVisible, setModalVisible] = useState(false);
  const [editName, setEditName] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (params.name) setName(params.name);
    if (params.phone) setPhone(params.phone);
    if (params.role) setRole(params.role);

    if (!params.name || !params.phone) {
      const loadMe = async () => {
        try {
          const token = await SecureStore.getItemAsync("auth_token");
          if (!token || !baseUrl) return;
          const res = await axios.get<{
            name: string | null;
            phone: string;
            role: string;
          }>(`${baseUrl}/user/me`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.data) {
            if (res.data.name) setName(res.data.name);
            if (res.data.phone) setPhone(res.data.phone);
            if (res.data.role) setRole(res.data.role);
          }
        } catch {
          // Non-blocking fallback
        }
      };
      loadMe();
    }
  }, [params.name, params.phone, params.role]);

  const handleOpenEditModal = () => {
    setEditName(name);
    setError(null);
    setModalVisible(true);
  };

  const handleSaveChanges = async () => {
    if (editName.trim().length < 2) {
      setError("Name must be at least 2 characters long.");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      if (!baseUrl) throw new Error("EXPO_PUBLIC_API_URL is missing");

      const token = await SecureStore.getItemAsync("auth_token");
      if (!token) throw new Error("Authentication token not found.");

      const response = await axios.put(
        `${baseUrl}/user/update`,
        { name: editName.trim() },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.status === 200) {
        const updatedName = editName.trim();
        setName(updatedName);
        setModalVisible(false);

        Alert.alert("Success", "Profile details updated successfully!", [
          {
            text: "OK",
            onPress: () => router.back(),
          },
        ]);
      }
    } catch (err: any) {
      console.error("Update Request Error:", err);
      setError(err.response?.data?.message || "Failed to update profile data.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1 }} className="flex-1 bg-gray-50" edges={["top"]}>
      <ProfileHeader
        title="Personal Info"
        rightElement={
          <TouchableOpacity onPress={handleOpenEditModal}>
            <Text className="text-primary font-bold tracking-wider text-sm uppercase">
              Edit
            </Text>
          </TouchableOpacity>
        }
      />

      <ScrollView className="pt-4" showsVerticalScrollIndicator={false}>
        <UserInfo
          name={name || "Valued Customer"}
          bio={`Account Type: ${role}`}
        />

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
                {name || "Not provided"}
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
                {phone ? `+91 ${phone}` : "Not provided"}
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
              <Text className="text-xl font-bold text-text">Edit Profile</Text>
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

            <View className="space-y-4">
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

              <View>
                <Text className="text-xs font-bold text-text-muted mb-2 uppercase tracking-wider">
                  Phone Number (Verified)
                </Text>
                <TextInput
                  value={phone ? `+91 ${phone}` : ""}
                  editable={false}
                  className="bg-gray-100 border border-gray-200 rounded-2xl p-4 text-base font-semibold text-gray-500"
                />
              </View>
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
                onPress={handleSaveChanges}
                className="flex-1 bg-primary p-4 rounded-2xl items-center justify-center shadow-sm"
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text className="text-white font-bold text-base">
                    Save Changes
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}
