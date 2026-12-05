import { Ionicons } from "@expo/vector-icons";
import axios from "axios";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import ItemFormModal, {
  ItemFormData,
  OWNER_ITEM_CATEGORIES,
} from "../../src/components/ItemFormModal";

const CATEGORIES = [
  { label: "All", enumValue: "ALL" },
  ...OWNER_ITEM_CATEGORIES,
];

export default function MenuEditorScreen() {
  const router = useRouter();
  const { restaurantId } = useLocalSearchParams<{ restaurantId: string }>();

  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [activeCat, setActiveCat] = useState("ALL");
  const [menuItems, setMenuItems] = useState<any[]>([]);

  const [isModalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<ItemFormData | null>(null);
  const hasMenuRef = useRef(false);
  hasMenuRef.current = menuItems.length > 0;

  const API_URL = process.env.EXPO_PUBLIC_API_URL;

  const fetchMenu = useCallback(async () => {
    if (!restaurantId) return;
    if (!hasMenuRef.current) setLoading(true);
    try {
      const token = await SecureStore.getItemAsync("auth_token");
      const response = await axios.get(
        `${API_URL}/restaurant/${restaurantId}/items`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setMenuItems(response.data.items);
      }
    } catch (error) {
      console.error("Failed to fetch menu:", error);
      Alert.alert("Error", "Could not load menu items from server.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [API_URL, restaurantId]);

  useEffect(() => {
    fetchMenu();
  }, [fetchMenu]);

  const filteredItems =
    activeCat === "ALL"
      ? menuItems
      : menuItems.filter((item) => item.category === activeCat);

  const toggleAvailability = async (id: string, currentStatus: boolean) => {
    const newStatus = !currentStatus;
    setMenuItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, isAvailable: newStatus } : item
      )
    );

    try {
      const token = await SecureStore.getItemAsync("auth_token");
      await axios.patch(
        `${API_URL}/restaurant/item/${id}`,
        { isAvailable: newStatus },
        { headers: { Authorization: `Bearer ${token}` } }
      );
    } catch {
      Alert.alert("Error", "Could not update availability.");
      fetchMenu();
    }
  };

  const deleteItem = (id: string) => {
    Alert.alert(
      "Delete Item",
      "Are you sure you want to remove this item from your menu?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const token = await SecureStore.getItemAsync("auth_token");
              await axios.delete(`${API_URL}/restaurant/delete-item/${id}`, {
                headers: { Authorization: `Bearer ${token}` },
              });
              fetchMenu();
            } catch {
              Alert.alert("Error", "Failed to delete item.");
            }
          },
        },
      ]
    );
  };

  const handleOpenCreate = () => {
    setEditingItem(null);
    setModalVisible(true);
  };

  const handleOpenEdit = (item: any) => {
    setEditingItem({
      id: item.id,
      name: item.name,
      description: item.description || "",
      price: item.price.toString(),
      category: item.category || "BURGER",
      imageUrl: item.imageUrl || "",
      isAvailable: item.isAvailable,
      isVeg: item.isVeg ?? true,
    });
    setModalVisible(true);
  };

  const handleSaveItem = async (data: ItemFormData) => {
    const token = await SecureStore.getItemAsync("auth_token");
    const formattedCategory = data.category.toUpperCase();

    try {
      if (data.id) {
        await axios.patch(
          `${API_URL}/restaurant/item/${data.id}`,
          {
            name: data.name,
            price: Number(data.price),
            description: data.description,
            imageUrl: data.imageUrl,
            isAvailable: data.isAvailable,
            isVeg: data.isVeg,
            category: formattedCategory,
          },
          { headers: { Authorization: `Bearer ${token}` } }
        );
      } else {
        await axios.post(
          `${API_URL}/restaurant/add-item`,
          {
            name: data.name,
            description: data.description,
            price: Number(data.price),
            imageUrl: data.imageUrl,
            category: formattedCategory,
            restaurantId,
            isAvailable: data.isAvailable,
            isVeg: data.isVeg,
          },
          { headers: { Authorization: `Bearer ${token}` } }
        );
      }

      fetchMenu();
      setModalVisible(false);
    } catch (error: any) {
      console.error(error.response?.data || error);
      Alert.alert(
        "Error",
        error.response?.data?.message || "Could not save item"
      );
    }
  };

  return (
    <SafeAreaView style={{ flex: 1 }} className="flex-1 bg-gray-50">
      <View className="px-6 py-4 bg-white border-b border-gray-100 flex-row justify-between items-center">
        <View className="flex-row items-center gap-4">
          <TouchableOpacity
            onPress={() => router.back()}
            className="w-10 h-10 bg-gray-50 rounded-full items-center justify-center"
          >
            <Ionicons name="chevron-back" size={24} color="#0D0D0D" />
          </TouchableOpacity>
          <Text className="text-2xl font-bold text-text">Menu Editor</Text>
        </View>

        <TouchableOpacity
          onPress={handleOpenCreate}
          className="w-10 h-10 bg-primary/10 rounded-full items-center justify-center"
        >
          <Ionicons name="add" size={24} color="#FF863B" />
        </TouchableOpacity>
      </View>

      <View className="bg-white pb-4">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="px-6 pt-4"
        >
          {CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat.enumValue}
              onPress={() => setActiveCat(cat.enumValue)}
              className={`px-5 py-2 rounded-full mr-3 border ${
                activeCat === cat.enumValue
                  ? "bg-black border-black"
                  : "bg-white border-gray-200"
              }`}
            >
              <Text
                className={`font-semibold ${
                  activeCat === cat.enumValue ? "text-white" : "text-text"
                }`}
              >
                {cat.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {loading && !refreshing ? (
        <View style={{ flex: 1 }} className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#FF863B" />
        </View>
      ) : (
        <ScrollView
          className="p-6"
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchMenu();
              }}
              colors={["#FF863B"]}
            />
          }
        >
          {filteredItems.length === 0 ? (
            <View className="items-center mt-10">
              <Text className="text-text-muted">
                No items found in this category.
              </Text>
            </View>
          ) : (
            filteredItems.map((item) => (
              <View
                key={item.id}
                className={`bg-white rounded-3xl p-4 shadow-sm border border-gray-100 mb-4 flex-row ${
                  !item.isAvailable && "opacity-60"
                }`}
              >
                {item.imageUrl ? (
                  <Image
                    source={{ uri: item.imageUrl }}
                    style={{
                      width: 80,
                      height: 80,
                      borderRadius: 16,
                      backgroundColor: "#F3F4F6",
                      marginRight: 16,
                    }}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                  />
                ) : (
                  <View className="w-20 h-20 rounded-2xl bg-gray-100 mr-4 items-center justify-center">
                    <Ionicons name="image-outline" size={24} color="#9CA3AF" />
                  </View>
                )}

                <View className="flex-1 justify-between py-1">
                  <View>
                    <Text
                      className="text-base font-bold text-text"
                      numberOfLines={1}
                    >
                      {item.name}
                    </Text>
                    <Text className="text-lg font-bold text-primary mt-1">
                      ₹{item.price.toFixed(2)}
                    </Text>
                  </View>

                  <View className="flex-row items-center justify-between mt-2">
                    <View className="flex-row items-center gap-2">
                      <Switch
                        trackColor={{ false: "#E5E7EB", true: "#86efac" }}
                        thumbColor={item.isAvailable ? "#16a34a" : "#f3f4f6"}
                        onValueChange={() =>
                          toggleAvailability(item.id, item.isAvailable)
                        }
                        value={item.isAvailable}
                        style={{
                          transform: [{ scaleX: 0.8 }, { scaleY: 0.8 }],
                        }}
                      />
                      <Text className="text-xs font-semibold text-text-muted">
                        {item.isAvailable ? "In Stock" : "Out of Stock"}
                      </Text>
                    </View>

                    <View className="flex-row gap-4">
                      <TouchableOpacity
                        onPress={() => handleOpenEdit(item)}
                        className="p-2 -m-2"
                      >
                        <Ionicons name="pencil" size={20} color="#3b82f6" />
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() => deleteItem(item.id)}
                        className="p-2 -m-2"
                      >
                        <Ionicons name="trash" size={20} color="#dc2626" />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              </View>
            ))
          )}
          <View className="h-10" />
        </ScrollView>
      )}

      <ItemFormModal
        visible={isModalVisible}
        initialData={editingItem}
        onClose={() => setModalVisible(false)}
        onSave={handleSaveItem}
      />
    </SafeAreaView>
  );
}
