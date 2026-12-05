import { Ionicons } from "@expo/vector-icons";
import axios from "axios";
import { useFocusEffect, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import RestaurantFormModal from "../../src/components/RestaurantFormModal";

export default function SelectRestaurantScreen() {
  const router = useRouter();
  const [restaurants, setRestaurants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const API_URL = process.env.EXPO_PUBLIC_API_URL;

  const fetchMyRestaurants = useCallback(async () => {
    try {
      setError(null);
      const token = await SecureStore.getItemAsync("auth_token");
      if (!token) {
        router.replace("/(auth)/login");
        return;
      }
      const response = await axios.get(`${API_URL}/restaurant/my-restaurants`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setRestaurants(response.data.data || []);
    } catch (err: any) {
      console.error("Error fetching", err);
      if (err?.response?.status === 401) {
        await SecureStore.deleteItemAsync("auth_token");
        router.replace("/(auth)/login");
        return;
      }
      setError(
        err?.response?.data?.message || "Failed to load your restaurants."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [API_URL, router]);

  useFocusEffect(
    useCallback(() => {
      fetchMyRestaurants();
    }, [fetchMyRestaurants])
  );

  const handleAddRestaurant = async (formData: any): Promise<boolean> => {
    try {
      const token = await SecureStore.getItemAsync("auth_token");
      if (!token) {
        Alert.alert("Session Expired", "Please log in again.");
        router.replace("/(auth)/login");
        return false;
      }
      const response = await axios.post(
        `${API_URL}/restaurant/add-restaurant`,
        formData,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (response.status === 201) {
        Alert.alert("Success", "Restaurant registered successfully!");
        setModalVisible(false);
        fetchMyRestaurants();
        return true;
      }
      return false;
    } catch (err: any) {
      Alert.alert(
        "Error",
        err.response?.data?.message || "Failed to create restaurant"
      );
      return false;
    }
  };

  if (loading && !refreshing) {
    return (
      <View
        style={{ flex: 1 }}
        className="flex-1 items-center justify-center bg-white"
      >
        <ActivityIndicator size="large" color="#FF863B" />
      </View>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1 }} className="flex-1 bg-gray-50">
      <ScrollView
        className="px-6 pt-6"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchMyRestaurants();
            }}
            colors={["#FF863B"]}
          />
        }
      >
        <View className="flex-row items-center justify-between mb-2">
          <Text className="text-3xl font-bold text-text flex-1">
            Your Restaurants
          </Text>
          <TouchableOpacity
            onPress={() => router.push("/(restaurant)/profile")}
            className="w-11 h-11 bg-white rounded-full items-center justify-center border border-gray-100 shadow-sm"
          >
            <Ionicons name="person-outline" size={20} color="#0D0D0D" />
          </TouchableOpacity>
        </View>
        <Text className="text-sm text-text-muted mb-8">
          Select or create a restaurant to manage.
        </Text>

        {error && (
          <View className="bg-red-50 border border-red-100 rounded-2xl p-4 mb-4 flex-row items-center gap-3">
            <Ionicons name="alert-circle" size={20} color="#EF4444" />
            <Text className="text-red-700 font-semibold text-sm flex-1">
              {error}
            </Text>
          </View>
        )}

        {restaurants.map((res: any) => (
          <TouchableOpacity
            key={res.id}
            onPress={() =>
              router.push({
                pathname: "/(restaurant)/dashboard",
                params: { restaurantId: res.id },
              })
            }
            className="bg-white rounded-4xl p-6 mb-4 shadow-sm border border-gray-100 flex-row items-center justify-between"
          >
            <View className="flex-row items-center gap-4 flex-1 pr-2">
              <View className="w-12 h-12 rounded-2xl bg-primary/10 items-center justify-center">
                <Ionicons name="restaurant" size={24} color="#FF863B" />
              </View>
              <View className="flex-1">
                <Text className="text-lg font-bold text-text" numberOfLines={1}>
                  {res.name}
                </Text>
                <Text className="text-xs text-text-muted">
                  {res.address?.city} • {res.status}
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
          </TouchableOpacity>
        ))}

        <TouchableOpacity
          onPress={() => setModalVisible(true)}
          className="border-2 border-dashed border-gray-300 rounded-4xl p-8 items-center justify-center mt-4 mb-10"
        >
          <View className="w-12 h-12 rounded-full bg-gray-100 items-center justify-center mb-2">
            <Ionicons name="add" size={28} color="#9CA3AF" />
          </View>
          <Text className="text-base font-bold text-gray-400">
            Add New Restaurant
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <RestaurantFormModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onSave={handleAddRestaurant}
      />
    </SafeAreaView>
  );
}
