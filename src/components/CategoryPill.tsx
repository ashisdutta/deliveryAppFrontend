import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import React, { memo, type ComponentProps } from "react";
import { ImageSourcePropType, Text, View } from "react-native";
import { TouchableOpacity } from "react-native-gesture-handler";

interface CategoryPillProps {
  title: string;
  imageSource?: ImageSourcePropType;
  iconName?: ComponentProps<typeof Ionicons>["name"];
  iconColor?: string;
  isActive: boolean;
  onPress: () => void;
}

function CategoryPill({
  title,
  imageSource,
  iconName,
  iconColor,
  isActive,
  onPress,
}: CategoryPillProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      style={{ marginRight: 20, alignItems: "center", width: 76 }}
    >
      <View
        className={`h-[68px] w-[68px] rounded-[22px] items-center justify-center overflow-hidden bg-white border-2 ${
          isActive ? "border-primary" : "border-gray-100"
        }`}
      >
        {imageSource ? (
          <Image
            source={imageSource}
            style={{ width: 52, height: 52 }}
            contentFit="contain"
            cachePolicy="memory-disk"
          />
        ) : iconName ? (
          <View className="w-[52px] h-[52px] items-center justify-center rounded-2xl bg-orange-50">
            <Ionicons
              name={iconName}
              size={26}
              color={iconColor ?? "#FF863B"}
            />
          </View>
        ) : null}
      </View>
      <Text
        numberOfLines={1}
        className={`mt-2 text-center text-[13px] w-full px-1 ${
          isActive ? "font-bold text-text" : "font-semibold text-text-muted"
        }`}
      >
        {title}
      </Text>
    </TouchableOpacity>
  );
}

export default memo(CategoryPill);
