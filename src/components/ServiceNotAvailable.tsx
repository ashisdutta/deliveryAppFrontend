import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { Text, TouchableOpacity, View } from "react-native";

interface ServiceNotAvailableProps {
  currentCity?: string;
  isLoggedIn?: boolean;
  onGuestPickCity?: () => void;
}

export default function ServiceNotAvailable({
  currentCity,
  isLoggedIn = true,
  onGuestPickCity,
}: ServiceNotAvailableProps) {
  const router = useRouter();

  const hasCity = Boolean(currentCity && currentCity.trim().length > 0);

  return (
    <View className="flex-1 items-center justify-center px-8 pt-12 pb-20">
      <View className="w-20 h-20 bg-gray-50 rounded-full items-center justify-center mb-4 border border-gray-100">
        <Ionicons name="location-outline" size={38} color="#9CA3AF" />
      </View>

      <Text className="text-xl font-bold text-text text-center">
        {hasCity ? "Service Not Available" : "Select Delivery Location"}
      </Text>

      <Text className="mt-2 text-sm text-text-muted text-center leading-6 max-w-[280px]">
        {hasCity
          ? `We haven't launched our services in ${currentCity} yet. Our partners are expanding fast!`
          : isLoggedIn
          ? "Add or select a delivery address to discover restaurants near you."
          : "Enter your city or log in to browse restaurants near you."}
      </Text>

      <TouchableOpacity
        onPress={() =>
          isLoggedIn
            ? router.push({
                pathname: "/(customer)/addresses",
                params: { selectable: "true" },
              })
            : onGuestPickCity
            ? onGuestPickCity()
            : router.push("/(auth)/login")
        }
        className="mt-6 bg-primary px-6 py-3 rounded-full shadow-sm active:opacity-90"
      >
        <Text className="text-white text-sm font-bold">
          {hasCity
            ? isLoggedIn
              ? "Change Location"
              : "Switch City"
            : isLoggedIn
            ? "Select Address"
            : "Enter City"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}
