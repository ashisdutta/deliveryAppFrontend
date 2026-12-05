import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import React, { memo } from "react";
import { Text, TouchableOpacity, View } from "react-native";

export interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  imageUrl: string;
  isVeg: boolean;
  instructions?: string;
}

function CartItemCard({
  item,
  onIncrement,
  onDecrement,
  onRemove,
}: {
  item: CartItem;
  onIncrement: () => void;
  onDecrement: () => void;
  onRemove?: () => void;
}) {
  return (
    <View className="mb-4 rounded-[24px] border border-gray-100 bg-white p-4">
      <View className="flex-row items-center gap-4">
        {item.imageUrl ? (
          <Image
            source={{ uri: item.imageUrl }}
            style={{
              width: 96,
              height: 96,
              borderRadius: 24,
              backgroundColor: "#F3F4F6",
            }}
            contentFit="cover"
            cachePolicy="memory-disk"
          />
        ) : (
          <View className="h-24 w-24 rounded-3xl bg-gray-100 items-center justify-center">
            <Ionicons name="fast-food-outline" size={28} color="#9CA3AF" />
          </View>
        )}

        <View className="flex-1 justify-between min-h-24">
          <View className="flex-row items-start justify-between gap-2">
            <View className="flex-1">
              <Text className="text-base font-bold text-text" numberOfLines={1}>
                {item.name}
              </Text>
              <Text className="mt-1 text-xs text-text-muted">
                {item.isVeg ? "Veg" : "Non-Veg"}
              </Text>
              {!!item.instructions && (
                <Text
                  className="mt-1 text-xs text-primary italic"
                  numberOfLines={2}
                >
                  Note: {item.instructions}
                </Text>
              )}
            </View>
            {onRemove && (
              <TouchableOpacity
                onPress={onRemove}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="trash-outline" size={18} color="#EF4444" />
              </TouchableOpacity>
            )}
          </View>

          <View className="flex-row items-center justify-between mt-2">
            <Text className="text-lg font-bold text-primary">
              ₹{(item.price * item.quantity).toFixed(2)}
            </Text>

            <View className="flex-row items-center rounded-2xl border border-gray-200 bg-gray-50 px-1 py-1">
              <TouchableOpacity
                onPress={onDecrement}
                className="rounded-full p-2"
              >
                <Ionicons name="remove" size={16} color="#FF863B" />
              </TouchableOpacity>

              <Text className="mx-2 text-base font-bold text-text">
                {item.quantity}
              </Text>

              <TouchableOpacity
                onPress={onIncrement}
                className="rounded-full p-2"
              >
                <Ionicons name="add" size={16} color="#FF863B" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

export default memo(CartItemCard);
