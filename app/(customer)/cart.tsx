import axios from "axios";
import { useFocusEffect, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import BackButton from "../../src/components/BackButton";
import CartItemCard from "../../src/components/CartItemCard";
import PrimaryButton from "../../src/components/PrimaryButton";
import { useCart } from "../../src/contexts/CartContext";

const API_URL = process.env.EXPO_PUBLIC_API_URL;

export default function CartScreen() {
  const router = useRouter();
  const { cartItems, updateQuantity, removeFromCart, clearCart } = useCart();

  const [calculating, setCalculating] = useState(false);
  const [addressMissing, setAddressMissing] = useState(false);
  const [requiresLogin, setRequiresLogin] = useState(false);
  const [priceError, setPriceError] = useState<string | null>(null);
  const [hasBreakdown, setHasBreakdown] = useState(false);
  const [breakdown, setBreakdown] = useState({
    subTotal: 0,
    deliveryFee: 0,
    taxAmount: 0,
    totalAmount: 0,
  });
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (cartItems.length === 0) return;

      let cancelled = false;
      if (debounceRef.current) clearTimeout(debounceRef.current);

      setCalculating(true);
      setAddressMissing(false);
      setRequiresLogin(false);
      setPriceError(null);

      debounceRef.current = setTimeout(async () => {
        try {
          const token = await SecureStore.getItemAsync("auth_token");
          if (!token) {
            if (!cancelled) setRequiresLogin(true);
            return;
          }

          const addressRes = await axios.get(
            `${API_URL}/user/addresses/default`,
            {
              headers: { Authorization: `Bearer ${token}` },
            }
          );

          const activeAddress = addressRes.data;

          if (!activeAddress || !activeAddress.id) {
            if (!cancelled) setAddressMissing(true);
            return;
          }

          const formattedItems = cartItems.map((item) => ({
            menuItemId: item.id,
            quantity: Number(item.quantity),
            ...(item.instructions ? { instructions: item.instructions } : {}),
          }));

          const payload = {
            restaurantId: cartItems[0].restaurantId,
            addressId: activeAddress.id,
            items: formattedItems,
          };

          const priceRes = await axios.post(
            `${API_URL}/order/calculate-price`,
            payload,
            {
              headers: { Authorization: `Bearer ${token}` },
            }
          );

          if (!cancelled) {
            setBreakdown(priceRes.data.breakdown);
            setHasBreakdown(true);
          }
        } catch (error: any) {
          console.error("Failed to calculate live prices:", error);
          if (cancelled) return;
          if (error?.response?.status === 401) {
            await SecureStore.deleteItemAsync("auth_token");
            setRequiresLogin(true);
          } else {
            setPriceError(
              error?.response?.data?.message ||
                "Could not calculate delivery fee for your selected address."
            );
          }
        } finally {
          if (!cancelled) setCalculating(false);
        }
      }, 250);

      return () => {
        cancelled = true;
        if (debounceRef.current) clearTimeout(debounceRef.current);
      };
    }, [cartItems])
  );

  const handleClearCart = () => {
    Alert.alert("Clear Cart", "Remove all items from your cart?", [
      { text: "Cancel", style: "cancel" },
      { text: "Clear", style: "destructive", onPress: clearCart },
    ]);
  };

  return (
    <SafeAreaView style={{ flex: 1 }} className="flex-1 bg-bg" edges={["top"]}>
      <View className="px-6 pt-4 flex-row items-center justify-between">
        <BackButton />
        {cartItems.length > 0 && (
          <TouchableOpacity
            onPress={handleClearCart}
            className="px-4 py-2 rounded-full bg-red-50 border border-red-100"
          >
            <Text className="text-xs font-bold text-red-600 uppercase">
              Clear Cart
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {cartItems.length === 0 ? (
        <View style={{ flex: 1 }} className="flex-1 px-6 items-center justify-center">
          <Text className="text-2xl font-bold text-text mb-2">
            Your cart is empty
          </Text>
          <Text className="text-center text-text-muted mb-6">
            Start adding items from restaurants to get started.
          </Text>
          <PrimaryButton
            title="Browse restaurants"
            onPress={() => router.push("/(customer)/menu")}
          />
        </View>
      ) : (
        <>
          <ScrollView
            className="flex-1 px-6 pt-6"
            showsVerticalScrollIndicator={false}
          >
            <Text className="text-3xl font-bold text-text">Your cart</Text>
            <Text className="mt-2 text-sm text-text-muted leading-6">
              Review your selected items before checkout.
            </Text>

            <View className="mt-6 space-y-4">
              {cartItems.map((item) => (
                <CartItemCard
                  key={item.id}
                  item={item}
                  onIncrement={() => updateQuantity(item.id, item.quantity + 1)}
                  onDecrement={() => updateQuantity(item.id, item.quantity - 1)}
                  onRemove={() => removeFromCart(item.id)}
                />
              ))}
            </View>

            <View className="mt-6 mb-8 rounded-[32px] bg-white p-6 shadow-sm border border-gray-100">
              <View className="flex-row items-center justify-between mb-4">
                <Text className="text-lg font-bold text-text">
                  Order summary
                </Text>
                {calculating && hasBreakdown && (
                  <ActivityIndicator size="small" color="#FF863B" />
                )}
              </View>

              {requiresLogin ? (
                <View className="py-4 items-center">
                  <Text className="text-sm text-red-500 font-medium text-center">
                    Please log in to calculate delivery fees and proceed to checkout.
                  </Text>
                  <TouchableOpacity
                    className="mt-3"
                    onPress={() => router.push("/(auth)/login")}
                  >
                    <Text className="text-primary font-bold">Log in</Text>
                  </TouchableOpacity>
                </View>
              ) : addressMissing ? (
                <View className="py-4 items-center">
                  <Text className="text-sm text-red-500 font-medium text-center">
                    Please add a delivery address to calculate delivery fees and
                    taxes.
                  </Text>
                  <TouchableOpacity
                    className="mt-2"
                    onPress={() =>
                      router.push({
                        pathname: "/(customer)/addresses",
                        params: { selectable: "true" },
                      })
                    }
                  >
                    <Text className="text-primary font-bold">
                      Select Address
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : priceError ? (
                <View className="py-4 items-center">
                  <Text className="text-sm text-red-500 font-medium text-center">
                    {priceError}
                  </Text>
                  <View className="flex-row gap-6 mt-3">
                    <TouchableOpacity
                      onPress={() =>
                        router.push({
                          pathname: "/(customer)/addresses",
                          params: { selectable: "true" },
                        })
                      }
                    >
                      <Text className="text-primary font-bold">
                        Change Address
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={handleClearCart}>
                      <Text className="text-red-500 font-bold">Clear Cart</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : calculating && !hasBreakdown ? (
                <View className="py-8 items-center justify-center">
                  <ActivityIndicator size="small" color="#FF863B" />
                  <Text className="text-text-muted text-xs mt-2">
                    Calculating final prices...
                  </Text>
                </View>
              ) : (
                <>
                  <View className="flex-row justify-between py-3">
                    <Text className="text-sm text-text-muted">Subtotal</Text>
                    <Text className="text-sm font-semibold text-text">
                      ₹{breakdown.subTotal.toFixed(2)}
                    </Text>
                  </View>
                  <View className="flex-row justify-between py-3">
                    <Text className="text-sm text-text-muted">Delivery</Text>
                    <Text className="text-sm font-semibold text-text">
                      ₹{breakdown.deliveryFee.toFixed(2)}
                    </Text>
                  </View>
                  <View className="flex-row justify-between py-3">
                    <Text className="text-sm text-text-muted">Tax (GST)</Text>
                    <Text className="text-sm font-semibold text-text">
                      ₹{breakdown.taxAmount.toFixed(2)}
                    </Text>
                  </View>
                  <View className="my-3 h-px bg-gray-100" />
                  <View className="flex-row justify-between">
                    <Text className="text-base font-bold text-text">Total</Text>
                    <Text className="text-base font-bold text-primary">
                      ₹{breakdown.totalAmount.toFixed(2)}
                    </Text>
                  </View>
                </>
              )}
            </View>
          </ScrollView>

          <View className="border-t border-gray-100 bg-white px-6 pt-6 pb-10">
            <PrimaryButton
              title={calculating ? "Calculating..." : "Proceed to payment"}
              onPress={() => router.push("/(customer)/checkout")}
              disabled={
                cartItems.length === 0 ||
                calculating ||
                addressMissing ||
                requiresLogin ||
                Boolean(priceError)
              }
            />
          </View>
        </>
      )}
    </SafeAreaView>
  );
}
