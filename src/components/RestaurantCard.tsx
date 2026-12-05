import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import React, { memo, useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";

export interface Restaurant {
  id: string;
  name: string;
  rating: number;
  eta: string;
  imageUrl: string;
  badge: string;
  offer?: string | null;
  description?: string | null;
  distanceKm?: number | null;
}

function RestaurantCard({
  restaurant,
  onPress,
}: {
  restaurant: Restaurant;
  onPress: (restaurant: Restaurant) => void;
}) {
  const [imgError, setImgError] = useState(false);
  const coverSource =
    !imgError && restaurant.imageUrl ? { uri: restaurant.imageUrl } : undefined;
  const distanceText =
    restaurant.distanceKm != null ? `${restaurant.distanceKm} km` : null;
  const ratingMeta = restaurant.badge ? `By ${restaurant.badge}` : "";

  return (
    <TouchableOpacity
      onPress={() => onPress(restaurant)}
      activeOpacity={0.9}
      className="mb-4 rounded-[28px] overflow-hidden bg-white border border-gray-100"
    >
      {coverSource ? (
        <Image
          source={coverSource}
          onError={() => setImgError(true)}
          style={{ width: "100%", height: 200, backgroundColor: "#F3F4F6" }}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={120}
        />
      ) : (
        <View className="w-full h-[200px] bg-gray-200 items-center justify-center">
          <Ionicons name="restaurant-outline" size={40} color="#9CA3AF" />
        </View>
      )}

      <View className="px-4 pt-2.5 pb-3">
        <View className="flex-row justify-between items-start gap-2">
          <Text className="flex-1 text-2xl font-bold text-text leading-5">
            {restaurant.name}
          </Text>
          <View className="items-end">
            <View className="rounded-full border border-accent-green px-2 py-0.5 shrink-0 flex-row items-center gap-0.5">
              <Ionicons name="star" size={11} color="#0DCC7B" />
              <Text className="text-text text-sm font-bold">
                {restaurant.rating.toFixed(1)}
              </Text>
            </View>
            {!!ratingMeta && (
              <Text className="text-text-muted text-[11px] mt-0.5 leading-tight">
                {ratingMeta}
              </Text>
            )}
          </View>
        </View>

        <View className="flex-row items-center mt-1">
          <Ionicons name="cloudy-outline" size={13} color="#6B7280" />
          <Text className="text-text-muted text-sm ml-1.5 leading-5">
            {restaurant.eta}
          </Text>
          {distanceText && (
            <>
              <Text className="text-gray-300 text-sm mx-1.5">|</Text>
              <Text className="text-text-muted text-sm leading-5">
                {distanceText}
              </Text>
            </>
          )}
        </View>

        {!!restaurant.offer && (
          <View className="flex-row items-center mt-1">
            <Ionicons name="pricetag" size={12} color="#2563EB" />
            <Text className="text-blue-600 text-sm ml-1.5 font-semibold leading-5 shrink">
              {restaurant.offer}
            </Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

export default memo(RestaurantCard);
