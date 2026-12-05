import { Ionicons } from "@expo/vector-icons";
import axios from "axios";
import { useFocusEffect, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useCallback, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

const baseUrl = process.env.EXPO_PUBLIC_API_URL;

interface ActiveOrderBarProps {
  bottomOffset?: number;
}

export default function ActiveOrderBar({
  bottomOffset = 24,
}: ActiveOrderBarProps) {
  const router = useRouter();
  const [orderStatus, setOrderStatus] = useState<string | null>(null);
  const [activeCount, setActiveCount] = useState<number>(0);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      let interval: ReturnType<typeof setInterval> | null = null;

      const clearOrder = () => {
        if (!cancelled) {
          setOrderStatus(null);
          setActiveCount(0);
        }
      };

      const fetchActiveOrdersFromDatabase = async () => {
        try {
          const token = await SecureStore.getItemAsync("auth_token");
          if (!token || !baseUrl) {
            clearOrder();
            return;
          }

          const response = await axios.get(
            `${baseUrl}/order/customer-order?type=ongoing&limit=10`,
            { headers: { Authorization: `Bearer ${token}` } }
          );

          const ongoingOrders = response.data?.orders || [];

          if (ongoingOrders.length === 0) {
            clearOrder();
            return;
          }

          const firstOrder = ongoingOrders[ongoingOrders.length - 1];
          if (!cancelled) {
            setOrderStatus(firstOrder.rawStatus);
            setActiveCount(ongoingOrders.length);
          }
        } catch (err: any) {
          if (err?.response?.status === 401) {
            clearOrder();
            if (interval) {
              clearInterval(interval);
              interval = null;
            }
          } else {
            console.warn("Error fetching live orders:", err?.message || err);
          }
        }
      };

      fetchActiveOrdersFromDatabase();
      interval = setInterval(fetchActiveOrdersFromDatabase, 5000);

      return () => {
        cancelled = true;
        if (interval) clearInterval(interval);
      };
    }, [])
  );

  if (!orderStatus) return null;

  let statusMessage = "Loading order...";
  let subMessage = "Tap here to track your live order";
  let iconName: any = "fast-food";

  switch (orderStatus) {
    case "PENDING":
      statusMessage = "Waiting for restaurant to accept...";
      iconName = "time-outline";
      break;
    case "ACCEPTED":
      statusMessage = "Your order has been Accepted!";
      iconName = "checkmark-circle-outline";
      break;
    case "PREPARING":
      statusMessage = "Your food is being prepared!";
      iconName = "restaurant-outline";
      break;
    case "OUT_FOR_DELIVERY":
      statusMessage = "Your food is on the way!";
      subMessage = "Driver is heading to your location";
      iconName = "bicycle-outline";
      break;
  }

  if (activeCount > 1) {
    subMessage = `You have ${activeCount} active orders. Tap to view.`;
  }

  return (
    <View
      style={[styles.container, { bottom: bottomOffset }]}
      className="absolute left-6 right-6 z-50"
    >
      <TouchableOpacity
        onPress={() => router.push("/(customer)/orders")}
        activeOpacity={0.9}
        className="flex-row items-center justify-between rounded-2xl px-5 py-4 shadow-xl"
        style={{ backgroundColor: "#FF863B" }}
      >
        <View
          className="flex-row items-center gap-3"
          style={{ flexDirection: "row", alignItems: "center" }}
        >
          <View
            className="bg-white/20 p-2 rounded-xl"
            style={{
              backgroundColor: "rgba(255,255,255,0.2)",
              borderRadius: 12,
              padding: 8,
            }}
          >
            <Ionicons name={iconName} size={22} color="white" />
          </View>
          <View style={{ marginLeft: 8 }}>
            <Text
              className="text-white font-bold text-sm"
              style={{ color: "white", fontWeight: "bold", fontSize: 14 }}
            >
              {statusMessage}
            </Text>
            <Text
              className="text-orange-100 text-xs mt-0.5"
              style={{ color: "#FFE4D6", fontSize: 12, marginTop: 2 }}
            >
              {subMessage}
            </Text>
          </View>
        </View>

        <Ionicons name="arrow-forward-circle" size={26} color="white" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    shadowColor: "#FF863B",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 8,
  },
});
