import { Ionicons } from "@expo/vector-icons";
import axios from "axios";
import * as ImagePicker from "expo-image-picker";
import * as SecureStore from "expo-secure-store";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import PrimaryButton from "./PrimaryButton";

export interface ItemFormData {
  id?: string;
  name: string;
  description: string;
  price: string;
  category: string;
  imageUrl: string;
  isAvailable: boolean;
  isVeg: boolean;
}

interface ItemFormModalProps {
  visible: boolean;
  initialData: ItemFormData | null;
  onClose: () => void;
  onSave: (data: ItemFormData) => Promise<void> | void;
}

export const OWNER_ITEM_CATEGORIES = [
  { label: "Burger", enumValue: "BURGER" },
  { label: "Pizza", enumValue: "PIZZA" },
  { label: "Biryani", enumValue: "BIRYANI" },
  { label: "Momos", enumValue: "MOMO" },
  { label: "Chinese", enumValue: "CHINESE" },
  { label: "Rolls", enumValue: "ROLLS" },
  { label: "North Indian", enumValue: "NORTH_INDIAN" },
  { label: "South Indian", enumValue: "SOUTH_INDIAN" },
  { label: "Thali", enumValue: "THALI" },
  { label: "Sandwich", enumValue: "SANDWICH" },
  { label: "Snacks", enumValue: "SNACKS" },
  { label: "Desserts", enumValue: "DESSERTS" },
  { label: "Beverages", enumValue: "BEVERAGES" },
  { label: "Others", enumValue: "OTHERS" },
];

export default function ItemFormModal({
  visible,
  initialData,
  onClose,
  onSave,
}: ItemFormModalProps) {
  const [formData, setFormData] = useState<ItemFormData>({
    name: "",
    description: "",
    price: "",
    category: "BURGER",
    imageUrl: "",
    isAvailable: true,
    isVeg: true,
  });

  const [isUploading, setIsUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const API_URL = process.env.EXPO_PUBLIC_API_URL;

  useEffect(() => {
    if (initialData) {
      setFormData(initialData);
    } else {
      setFormData({
        name: "",
        description: "",
        price: "",
        category: "BURGER",
        imageUrl: "",
        isAvailable: true,
        isVeg: true,
      });
    }
  }, [initialData, visible]);

  const handlePickImage = async () => {
    const permissionResult =
      await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissionResult.granted) {
      Alert.alert(
        "Permission Required",
        "Please allow access to your photos to upload an image."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images" as any,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (result.canceled) return;
    const asset = result.assets[0];

    const fileSizeMB = asset.fileSize ? asset.fileSize / (1024 * 1024) : 0;
    if (fileSizeMB > 15) {
      Alert.alert(
        "File Too Large",
        "Please select an image smaller than 15MB."
      );
      return;
    }

    uploadToImageKit(asset.uri);
  };

  const uploadToImageKit = async (uri: string) => {
    setIsUploading(true);
    try {
      const token = await SecureStore.getItemAsync("auth_token");

      const authResponse = await axios.get(`${API_URL}/upload/imagekit-auth`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const { signature, expire, token: imageKitToken } = authResponse.data;

      const filename = uri.split("/").pop() || `upload-${Date.now()}.jpg`;
      const match = /\.(\w+)$/.exec(filename);
      const fileType = match ? `image/${match[1]}` : `image/jpeg`;

      const fileData = new FormData();
      fileData.append("file", {
        uri,
        name: filename,
        type: fileType,
      } as any);

      fileData.append(
        "publicKey",
        process.env.EXPO_PUBLIC_IMAGEKIT_PUBLIC_KEY!
      );
      fileData.append("signature", signature);
      fileData.append("expire", expire.toString());
      fileData.append("token", imageKitToken);
      fileData.append("folder", "/menu_items");
      fileData.append("fileName", filename);

      const response = await fetch(
        "https://upload.imagekit.io/api/v1/files/upload",
        {
          method: "POST",
          body: fileData,
        }
      );

      const responseData = await response.json();

      if (!response.ok) {
        console.error("ImageKit Error Raw Response:", responseData);
        throw new Error(responseData.message || "Failed to upload to ImageKit");
      }

      setFormData((prev) => ({ ...prev, imageUrl: responseData.url }));
    } catch (error) {
      console.error("Upload Error Detailed Log:", error);
      Alert.alert("Upload Failed", "Could not complete image upload.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleSave = async () => {
    if (saving || isUploading) return;
    const numericPrice = Number(formData.price);
    if (!formData.name.trim() || !formData.category) {
      Alert.alert("Error", "Please enter an item name and category.");
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      Alert.alert("Invalid Price", "Please enter a valid positive price.");
      return;
    }

    try {
      setSaving(true);
      await onSave({
        ...formData,
        name: formData.name.trim(),
        description: formData.description.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1 justify-end bg-black/60"
      >
        <TouchableOpacity
          className="flex-1"
          onPress={onClose}
          activeOpacity={1}
        />
        <View className="bg-white rounded-t-[32px] pt-4 pb-8 max-h-[90%] relative shadow-lg">
          <View className="absolute -top-14 self-center">
            <TouchableOpacity
              onPress={onClose}
              className="w-10 h-10 bg-gray-800 rounded-full items-center justify-center"
            >
              <Ionicons name="close" size={20} color="#fff" />
            </TouchableOpacity>
          </View>
          <View className="px-6 pb-4 border-b border-gray-100">
            <Text className="text-2xl font-bold text-text">
              {initialData ? "Edit Item" : "Create New Item"}
            </Text>
          </View>
          <ScrollView
            showsVerticalScrollIndicator={false}
            className="px-6 pt-4"
          >
            <View className="mb-6 items-center">
              <TouchableOpacity
                onPress={handlePickImage}
                disabled={isUploading}
                className="w-32 h-32 bg-gray-100 rounded-3xl border-2 border-dashed border-gray-300 items-center justify-center overflow-hidden"
              >
                {isUploading ? (
                  <ActivityIndicator size="large" color="#FF863B" />
                ) : formData.imageUrl ? (
                  <Image
                    source={{ uri: formData.imageUrl }}
                    className="w-full h-full"
                  />
                ) : (
                  <View className="items-center">
                    <Ionicons name="camera-outline" size={32} color="#9CA3AF" />
                    <Text className="text-xs text-text-muted mt-2 font-bold uppercase">
                      Add Photo
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
            <View className="mb-4">
              <Text className="text-sm font-bold text-text-muted uppercase tracking-wider mb-2">
                Item Name *
              </Text>
              <View className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
                <TextInput
                  value={formData.name}
                  onChangeText={(t) => setFormData({ ...formData, name: t })}
                  placeholder="e.g. Cheese Beast Burger"
                  placeholderTextColor="#9CA3AF"
                  className="text-base text-text"
                />
              </View>
            </View>
            <View className="mb-4">
              <Text className="text-sm font-bold text-text-muted uppercase tracking-wider mb-2">
                Price (₹) *
              </Text>
              <View className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
                <TextInput
                  value={formData.price}
                  onChangeText={(t) => setFormData({ ...formData, price: t })}
                  placeholder="0.00"
                  keyboardType="numeric"
                  placeholderTextColor="#9CA3AF"
                  className="text-base text-text"
                />
              </View>
            </View>
            <View className="mb-4">
              <Text className="text-sm font-bold text-text-muted uppercase tracking-wider mb-2">
                Category *
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                className="flex-row"
              >
                {OWNER_ITEM_CATEGORIES.map((cat) => (
                  <TouchableOpacity
                    key={cat.enumValue}
                    onPress={() =>
                      setFormData({ ...formData, category: cat.enumValue })
                    }
                    className={`px-4 py-2 rounded-full mr-2 border ${
                      formData.category === cat.enumValue
                        ? "bg-black border-black"
                        : "bg-white border-gray-200"
                    }`}
                  >
                    <Text
                      className={`font-semibold ${
                        formData.category === cat.enumValue
                          ? "text-white"
                          : "text-text"
                      }`}
                    >
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
            <View className="mb-4">
              <Text className="text-sm font-bold text-text-muted uppercase tracking-wider mb-2">
                Description
              </Text>
              <View className="bg-gray-50 rounded-2xl p-4 border border-gray-100 h-24">
                <TextInput
                  value={formData.description}
                  onChangeText={(t) =>
                    setFormData({ ...formData, description: t })
                  }
                  placeholder="Describe the ingredients..."
                  placeholderTextColor="#9CA3AF"
                  multiline
                  style={{ textAlignVertical: "top" }}
                  className="flex-1 text-base text-text"
                />
              </View>
            </View>
            <View className="flex-row items-center justify-between bg-gray-50 rounded-2xl p-4 border border-gray-100 mb-3">
              <Text className="text-base font-bold text-text">
                Pure Veg Dish
              </Text>
              <Switch
                trackColor={{ false: "#FECACA", true: "#86efac" }}
                thumbColor={formData.isVeg ? "#16a34a" : "#ef4444"}
                onValueChange={(val) =>
                  setFormData({ ...formData, isVeg: val })
                }
                value={formData.isVeg}
              />
            </View>
            <View className="flex-row items-center justify-between bg-gray-50 rounded-2xl p-4 border border-gray-100 mb-8">
              <Text className="text-base font-bold text-text">
                Currently Available
              </Text>
              <Switch
                trackColor={{ false: "#E5E7EB", true: "#86efac" }}
                thumbColor={formData.isAvailable ? "#16a34a" : "#f3f4f6"}
                onValueChange={(val) =>
                  setFormData({ ...formData, isAvailable: val })
                }
                value={formData.isAvailable}
              />
            </View>
          </ScrollView>
          <View className="px-6 pt-4 border-t border-gray-100">
            <PrimaryButton
              title={saving ? "Saving..." : "Save Item Details"}
              onPress={handleSave}
              disabled={isUploading || saving}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
