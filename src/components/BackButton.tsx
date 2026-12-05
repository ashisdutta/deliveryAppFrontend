import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { TouchableOpacity } from "react-native";

interface BackButtonProps {
  onPress?: () => void;
}

export default function BackButton({ onPress }: BackButtonProps) {
  const router = useRouter();

  const handlePress = () => {
    if (onPress) {
      onPress();
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  return (
    <TouchableOpacity
      onPress={handlePress}
      className="w-12 h-12 bg-white rounded-full items-center justify-center shadow-sm"
    >
      <Ionicons name="chevron-back" size={24} color="#0d0d0d" />
    </TouchableOpacity>
  );
}
