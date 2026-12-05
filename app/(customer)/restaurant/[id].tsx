import { Ionicons } from "@expo/vector-icons";
import axios from "axios";
import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import BackButton from "../../../src/components/BackButton";
import FloatingCartBanner from "../../../src/components/FloatingCartBanner";
import FoodGridCard, {
  GridFoodItem,
} from "../../../src/components/FoodGridCard";
import ItemDetailModal from "../../../src/components/itemDetailModel";
import { useCart } from "../../../src/contexts/CartContext";

const FALLBACK_IMAGE =
  "https://images.pexels.com/photos/6546548/pexels-photo-6546548.jpeg";

const baseUrl = process.env.EXPO_PUBLIC_API_URL;

interface RestaurantDetails {
  id: string;
  name: string;
  imageUrl?: string | null;
  rating?: number;
  eta?: string;
  description?: string | null;
  isOpen?: boolean;
  menuItems?: GridFoodItem[];
}

export default function RestaurantScreen() {
  const { id, name, imageUrl, rating, eta, description, distanceKm } =
    useLocalSearchParams<{
      id: string;
      name?: string;
      imageUrl?: string;
      rating?: string;
      eta?: string;
      description?: string;
      distanceKm?: string;
    }>();

  const [selectedItem, setSelectedItem] = useState<GridFoodItem | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const [restaurantInfo, setRestaurantInfo] = useState<RestaurantDetails>({
    id: id || "",
    name: name || "",
    imageUrl: imageUrl || null,
    rating: rating ? Number(rating) : 4.0,
    eta: eta || "25-35 min",
    description: description || null,
  });
  const [items, setItems] = useState<GridFoodItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { cartItems, addToCart, updateQuantity, removeFromCart } = useCart();

  useEffect(() => {
    const fetchRestaurantAndMenu = async () => {
      if (!id || !baseUrl) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const res = await axios.get<{
          success: boolean;
          data: RestaurantDetails;
        }>(`${baseUrl}/customer/restaurants/${id}`);

        const data = res.data?.data;
        if (data) {
          setRestaurantInfo(data);
          const loadedItems = (data.menuItems || []).map((item) => ({
            ...item,
            restaurantName: data.name,
          }));
          setItems(loadedItems);
        } else {
          throw new Error("Invalid format returned from server");
        }
      } catch (err: any) {
        console.error("Error loading restaurant details:", err);
        setError(
          err?.response?.data?.message || "Could not load the restaurant menu."
        );
        setItems([]);
      } finally {
        setLoading(false);
      }
    };

    fetchRestaurantAndMenu();
  }, [id]);

  const handleOpenItem = useCallback((item: GridFoodItem) => {
    setSelectedItem(item);
    setModalVisible(true);
  }, []);

  const resolvedRestaurantName =
    restaurantInfo.name || name || "Kitchen Partner";

  const handleAddToCart = useCallback(
    (item: GridFoodItem, quantity: number, instructions: string) => {
      addToCart({
        id: item.id,
        name: item.name,
        price: item.price,
        quantity,
        imageUrl: item.imageUrl,
        isVeg: item.isVeg ?? true,
        restaurantId: id || item.restaurantId,
        restaurantName: resolvedRestaurantName,
        instructions,
      });
      setModalVisible(false);
    },
    [addToCart, id, resolvedRestaurantName]
  );

  const cartQuantities = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of cartItems) map[c.id] = c.quantity;
    return map;
  }, [cartItems]);
  const cartQuantitiesRef = useRef(cartQuantities);
  cartQuantitiesRef.current = cartQuantities;

  const quickAdd = useCallback(
    (item: GridFoodItem) => {
      addToCart({
        id: item.id,
        name: item.name,
        price: item.price,
        quantity: 1,
        imageUrl: item.imageUrl,
        isVeg: item.isVeg ?? true,
        restaurantId: id || item.restaurantId,
        restaurantName: resolvedRestaurantName,
      });
    },
    [addToCart, id, resolvedRestaurantName]
  );

  const handleIncrease = useCallback(
    (item: GridFoodItem) => {
      const currentQty = cartQuantitiesRef.current[item.id] || 0;
      updateQuantity(item.id, currentQty + 1);
    },
    [updateQuantity]
  );

  const handleDecrease = useCallback(
    (item: GridFoodItem) => {
      const currentQty = cartQuantitiesRef.current[item.id] || 0;
      if (currentQty <= 1) {
        removeFromCart(item.id);
      } else {
        updateQuantity(item.id, currentQty - 1);
      }
    },
    [removeFromCart, updateQuantity]
  );

  const headerElement = useMemo(
    () => (
      <View>
        <View className="relative w-full h-72 bg-gray-100 rounded-b-[40px] overflow-hidden">
          <Image
            source={{
              uri: restaurantInfo.imageUrl || imageUrl || FALLBACK_IMAGE,
            }}
            style={{ width: "100%", height: "100%" }}
            contentFit="cover"
            cachePolicy="memory-disk"
          />
          <SafeAreaView className="absolute top-0 w-full px-6 pt-4 flex-row justify-between">
            <BackButton />
          </SafeAreaView>
        </View>

        <View className="px-6 pt-6 mb-2">
          <View className="flex-row items-center gap-6 mb-4">
            <View className="flex-row items-center gap-1">
              <Ionicons name="star" size={18} color="#FF863B" />
              <Text className="text-sm font-bold text-text">
                {(restaurantInfo.rating ?? 4.0).toFixed(1)}
              </Text>
            </View>
            {!!distanceKm && (
              <View className="flex-row items-center gap-1">
                <Ionicons name="car-outline" size={20} color="#FF863B" />
                <Text className="text-sm text-text-muted">{distanceKm} km</Text>
              </View>
            )}
            <View className="flex-row items-center gap-1">
              <Ionicons name="time-outline" size={20} color="#FF863B" />
              <Text className="text-sm text-text-muted">
                {restaurantInfo.eta || eta || "25-35 min"}
              </Text>
            </View>
          </View>

          <Text className="text-3xl font-bold text-text mb-2">
            {resolvedRestaurantName}
          </Text>
          {restaurantInfo.isOpen === false && (
            <View className="self-start bg-red-50 border border-red-200 px-3 py-1 rounded-full mb-3">
              <Text className="text-xs font-bold text-red-600">
                Currently Closed
              </Text>
            </View>
          )}
          <Text className="text-sm text-text-muted leading-6 mb-6">
            {restaurantInfo.description ||
              description ||
              "Delicious meals prepared fresh daily with quality ingredients."}
          </Text>

          <Text className="text-xl font-bold text-text mb-2">
            Full Menu ({items.length} items)
          </Text>
        </View>
      </View>
    ),
    [
      restaurantInfo.imageUrl,
      restaurantInfo.rating,
      restaurantInfo.eta,
      restaurantInfo.isOpen,
      restaurantInfo.description,
      imageUrl,
      distanceKm,
      eta,
      resolvedRestaurantName,
      description,
      items.length,
    ]
  );

  const renderGridItem = useCallback(
    ({ item }: { item: GridFoodItem }) => (
      <FoodGridCard
        item={item}
        onPress={handleOpenItem}
        onAdd={quickAdd}
        cartQuantity={cartQuantities[item.id] || 0}
        onIncrease={handleIncrease}
        onDecrease={handleDecrease}
      />
    ),
    [handleOpenItem, quickAdd, cartQuantities, handleIncrease, handleDecrease]
  );

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1 }} className="flex-1 bg-gray-50">
        <View className="px-6 pt-4">
          <BackButton />
        </View>
        <View style={{ flex: 1 }} className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#FF863B" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={{ flex: 1 }} className="flex-1 bg-gray-50">
      {error ? (
        <SafeAreaView style={{ flex: 1 }} className="flex-1 bg-gray-50 px-6 pt-4">
          <BackButton />
          <View className="bg-red-100 border border-red-300 rounded-2xl p-4 mt-6">
            <Text className="text-red-700 text-sm font-semibold">{error}</Text>
          </View>
        </SafeAreaView>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={headerElement}
          renderItem={renderGridItem}
          extraData={cartQuantities}
          initialNumToRender={8}
          maxToRenderPerBatch={6}
          windowSize={5}
          removeClippedSubviews={true}
          numColumns={2}
          columnWrapperStyle={{
            justifyContent: "space-between",
            paddingHorizontal: 24,
          }}
          ListEmptyComponent={
            <View className="py-12 flex items-center justify-center">
              <Text className="text-gray-400 font-semibold text-base">
                No available items in this kitchen right now.
              </Text>
            </View>
          }
          contentContainerStyle={{ paddingBottom: 120 }}
          showsVerticalScrollIndicator={false}
          bounces={false}
        />
      )}

      <ItemDetailModal
        visible={modalVisible}
        item={selectedItem}
        onClose={() => setModalVisible(false)}
        onAddToCart={handleAddToCart}
      />

      <FloatingCartBanner />
    </View>
  );
}
