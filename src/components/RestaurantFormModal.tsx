import { Ionicons } from "@expo/vector-icons";
import axios from "axios";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import * as SecureStore from "expo-secure-store";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import PrimaryButton from "./PrimaryButton";
import { getLocationWithTimeout } from "../utils/locationHelper";

interface RestaurantFormModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (data: any) => Promise<boolean> | void;
}

export default function RestaurantFormModal({
  visible,
  onClose,
  onSave,
}: RestaurantFormModalProps) {
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    street: "",
    city: "",
    state: "",
    zipCode: "",
    latitude: 0,
    longitude: 0,
    imageUrl: "",
  });

  const [isUploading, setIsUploading] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const API_URL = process.env.EXPO_PUBLIC_API_URL;

  const handlePickImage = async () => {
    const permissionResult =
      await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissionResult.granted) {
      Alert.alert(
        "Permission Required",
        "Please allow access to your photos to upload a cover banner."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images" as any,
      allowsEditing: true,
      aspect: [16, 9], // Landscape wide aspect ratio for store banners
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

      const filename = uri.split("/").pop() || `restaurant-banner-${Date.now()}.jpg`;
      const match = /\.(\w+)$/.exec(filename);
      const fileType = match ? `image/${match[1]}` : "image/jpeg";

      const fileData = new FormData();
      fileData.append("file", {
        uri: Platform.OS === "ios" ? uri.replace("file://", "") : uri,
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
      fileData.append("folder", "/restaurant_banners");
      fileData.append("fileName", filename);

      const uploadResponse = await fetch(
        "https://upload.imagekit.io/api/v1/files/upload",
        {
          method: "POST",
          body: fileData,
        }
      );

      const uploadData = await uploadResponse.json();
      if (!uploadResponse.ok) {
        throw new Error(uploadData?.message || "Upload failed");
      }

      setFormData((prev) => ({ ...prev, imageUrl: uploadData.url }));
    } catch (error) {
      console.error("Banner Upload Error:", error);
      Alert.alert("Upload Failed", "Could not upload store banner.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleUseCurrentLocation = async () => {
    try {
      setIsLocating(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission Denied",
          "Allow location access or enter full address details so we can geocode them."
        );
        return;
      }
      const pos = await getLocationWithTimeout(4000);
      if (!pos) {
        Alert.alert(
          "Location Unavailable",
          "Could not get a GPS fix right now. Please enter the full address and save to geocode it."
        );
        return;
      }
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      const places = await Location.reverseGeocodeAsync({
        latitude: lat,
        longitude: lng,
      });
      const place = places[0];
      setFormData((prev) => ({
        ...prev,
        street:
          prev.street ||
          [place?.name, place?.street].filter(Boolean).join(", "),
        city: prev.city || place?.city || place?.subregion || "",
        state: prev.state || place?.region || "",
        zipCode: prev.zipCode || place?.postalCode || "",
        latitude: lat,
        longitude: lng,
      }));
    } catch (err) {
      console.error("Restaurant GPS Error:", err);
      Alert.alert("Location Error", "Could not fetch current GPS location.");
    } finally {
      setIsLocating(false);
    }
  };

  const handleSave = async () => {
    if (
      !formData.name.trim() ||
      !formData.street.trim() ||
      !formData.city.trim() ||
      !formData.state.trim() ||
      !formData.zipCode.trim()
    ) {
      Alert.alert(
        "Error",
        "Please fill in the store name and full address details (including state)."
      );
      return;
    }

    let finalLat = formData.latitude;
    let finalLng = formData.longitude;

    if (finalLat === 0 && finalLng === 0) {
      try {
        setIsLocating(true);
        const queries = [
          `${formData.street.trim()}, ${formData.city.trim()}, ${formData.state.trim()}, ${formData.zipCode.trim()}, India`,
          `${formData.city.trim()}, ${formData.state.trim()}, ${formData.zipCode.trim()}, India`,
          `${formData.city.trim()}, ${formData.state.trim()}, India`,
        ];

        for (const q of queries) {
          const results = await Location.geocodeAsync(q);
          if (results.length > 0) {
            finalLat = results[0].latitude;
            finalLng = results[0].longitude;
            break;
          }
        }
      } catch (err) {
        console.error("Restaurant geocoding error:", err);
      } finally {
        setIsLocating(false);
      }
    }

    if (finalLat === 0 && finalLng === 0) {
      Alert.alert(
        "Location Required",
        "Could not determine geographic coordinates for this restaurant address. Please tap 'Use Current GPS Location' or check your address spelling."
      );
      return;
    }

    if (isSaving) return;
    try {
      setIsSaving(true);
      const result = await onSave({
        ...formData,
        name: formData.name.trim(),
        street: formData.street.trim(),
        city: formData.city.trim(),
        state: formData.state.trim(),
        zipCode: formData.zipCode.trim(),
        latitude: finalLat,
        longitude: finalLng,
      });

      if (result !== false) {
        setFormData({
          name: "",
          description: "",
          street: "",
          city: "",
          state: "",
          zipCode: "",
          latitude: 0,
          longitude: 0,
          imageUrl: "",
        });
      }
    } finally {
      setIsSaving(false);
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
        <View className="bg-white rounded-t-[40px] pt-4 pb-8 max-h-[90%] relative shadow-lg">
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
              Register Restaurant
            </Text>
          </View>
          <ScrollView
            showsVerticalScrollIndicator={false}
            className="px-6 pt-4"
          >
            <View className="mb-6">
              <Text className="text-sm font-bold text-text-muted uppercase tracking-wider mb-2">
                Store Banner Image
              </Text>
              <TouchableOpacity
                onPress={handlePickImage}
                disabled={isUploading}
                className="w-full h-40 bg-gray-100 rounded-3xl border-2 border-dashed border-gray-300 items-center justify-center overflow-hidden"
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
                    <Ionicons name="image-outline" size={32} color="#9CA3AF" />
                    <Text className="text-xs text-text-muted mt-2 font-bold uppercase">
                      Upload Cover Photo
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
            <Text className="text-xs font-bold text-primary uppercase tracking-widest mb-4">
              Basic Information
            </Text>
            <View className="mb-4">
              <Text className="text-sm font-bold text-text-muted mb-2">
                Restaurant Name *
              </Text>
              <TextInput
                value={formData.name}
                onChangeText={(t) => setFormData({ ...formData, name: t })}
                className="bg-gray-50 rounded-2xl p-4 border border-gray-100 text-base"
                placeholder="e.g. The Spicy Hub"
              />
            </View>
            <View className="mb-6">
              <Text className="text-sm font-bold text-text-muted mb-2">
                Description
              </Text>
              <TextInput
                value={formData.description}
                onChangeText={(t) =>
                  setFormData({ ...formData, description: t })
                }
                multiline
                numberOfLines={3}
                className="bg-gray-50 rounded-2xl p-4 border border-gray-100 text-base h-24"
                placeholder="Tell customers about your kitchen..."
              />
            </View>
            <View className="flex-row items-center justify-between mb-4">
              <Text className="text-xs font-bold text-primary uppercase tracking-widest">
                Location Details
              </Text>
              <TouchableOpacity
                onPress={handleUseCurrentLocation}
                disabled={isLocating}
                className="flex-row items-center gap-1.5 bg-primary/10 px-3 py-1.5 rounded-full"
              >
                <Ionicons name="locate" size={14} color="#FF863B" />
                <Text className="text-xs font-bold text-primary">
                  {isLocating ? "Locating..." : "Use Current GPS"}
                </Text>
              </TouchableOpacity>
            </View>
            <View className="mb-4">
              <Text className="text-sm font-bold text-text-muted mb-2">
                Street Address *
              </Text>
              <TextInput
                value={formData.street}
                onChangeText={(t) =>
                  setFormData({ ...formData, street: t, latitude: 0, longitude: 0 })
                }
                className="bg-gray-50 rounded-2xl p-4 border border-gray-100 text-base"
                placeholder="123 Food Street"
              />
            </View>
            <View className="flex-row gap-4 mb-4">
              <View className="flex-1">
                <Text className="text-sm font-bold text-text-muted mb-2">
                  City *
                </Text>
                <TextInput
                  value={formData.city}
                  onChangeText={(t) =>
                    setFormData({ ...formData, city: t, latitude: 0, longitude: 0 })
                  }
                  className="bg-gray-50 rounded-2xl p-4 border border-gray-100 text-base"
                  placeholder="Mumbai"
                />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-bold text-text-muted mb-2">
                  State *
                </Text>
                <TextInput
                  value={formData.state}
                  onChangeText={(t) =>
                    setFormData({ ...formData, state: t, latitude: 0, longitude: 0 })
                  }
                  className="bg-gray-50 rounded-2xl p-4 border border-gray-100 text-base"
                  placeholder="MH"
                />
              </View>
            </View>
            <View className="mb-8">
              <Text className="text-sm font-bold text-text-muted mb-2">
                Zip Code *
              </Text>
              <TextInput
                value={formData.zipCode}
                onChangeText={(t) =>
                  setFormData({ ...formData, zipCode: t, latitude: 0, longitude: 0 })
                }
                keyboardType="numeric"
                className="bg-gray-50 rounded-2xl p-4 border border-gray-100 text-base"
                placeholder="400001"
              />
            </View>
          </ScrollView>
          <View className="px-6 pt-4 border-t border-gray-100">
            <PrimaryButton
              title={
                isLocating
                  ? "Resolving location..."
                  : isSaving
                  ? "Creating..."
                  : "Create Restaurant"
              }
              onPress={handleSave}
              disabled={isUploading || isLocating || isSaving}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
