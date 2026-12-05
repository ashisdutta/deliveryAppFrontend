import { Ionicons } from "@expo/vector-icons";
import axios from "axios";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const TABS = [
  { key: "PENDING", label: "Pending" },
  { key: "PREPARING", label: "Preparing" },
  { key: "OUT_FOR_DELIVERY", label: "Out" },
  { key: "PAST", label: "Past" },
] as const;

export default function LiveOrdersScreen() {
  const router = useRouter();
  const { restaurantId } = useLocalSearchParams<{ restaurantId: string }>();

  const [activeTab, setActiveTab] =
    useState<(typeof TABS)[number]["key"]>("PENDING");
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const ordersSnapshotRef = useRef("");

  const API_URL = process.env.EXPO_PUBLIC_API_URL;

  const fetchOrders = useCallback(
    async (silent = false) => {
      if (!restaurantId) return;
      if (!silent) setLoading(true);

      try {
        const token = await SecureStore.getItemAsync("auth_token");
        const response = await axios.get(
          `${API_URL}/order/restaurant/${restaurantId}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );

        const backendOrders = response.data.orders || [];

        const formattedOrders = backendOrders.map((o: any) => ({
          id: o.id,
          customerName: o.user?.name || "Customer",
          customerPhone: o.user?.phone || "No phone provided",
          status: o.status,
          paymentMethod: o.paymentMethod,
          paymentStatus: o.paymentStatus,
          totalAmount: o.totalAmount,
          address: o.address
            ? `${o.address.street}, ${o.address.city}, ${o.address.zipCode}`
            : "No address provided",
          items: o.items.map((i: any) => ({
            name: i.menuItem?.name || "Unknown Item",
            qty: i.quantity,
            instructions: i.instructions,
          })),
          time: new Date(o.createdAt).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        }));

        const snapshot = JSON.stringify(formattedOrders);
        if (snapshot !== ordersSnapshotRef.current) {
          ordersSnapshotRef.current = snapshot;
          setOrders(formattedOrders);
        }
      } catch {
        if (!silent) Alert.alert("Error", "Could not load live orders.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [API_URL, restaurantId]
  );

  useFocusEffect(
    useCallback(() => {
      fetchOrders(false);
      const interval = setInterval(() => fetchOrders(true), 10000);
      return () => clearInterval(interval);
    }, [fetchOrders])
  );

  const handleRefresh = () => {
    setRefreshing(true);
    fetchOrders(true);
  };

  const filteredOrders = orders.filter((o) => {
    if (activeTab === "PENDING") {
      return o.status === "PENDING" || o.status === "ACCEPTED";
    }
    if (activeTab === "PAST") {
      return o.status === "DELIVERED" || o.status === "CANCELLED";
    }
    return o.status === activeTab;
  });

  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    try {
      const token = await SecureStore.getItemAsync("auth_token");

      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
      );

      await axios.patch(
        `${API_URL}/order/${orderId}/status`,
        { status: newStatus },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
    } catch (err: any) {
      Alert.alert(
        "Error",
        err?.response?.data?.message || "Failed to update order status"
      );
      fetchOrders(true);
    }
  };

  const confirmRejectOrder = (orderId: string) => {
    Alert.alert(
      "Reject Order",
      "Are you sure you want to reject and cancel this order?",
      [
        { text: "No", style: "cancel" },
        {
          text: "Reject Order",
          style: "destructive",
          onPress: () => updateOrderStatus(orderId, "CANCELLED"),
        },
      ]
    );
  };

  return (
    <SafeAreaView style={{ flex: 1 }} className="flex-1 bg-gray-50">
      <View className="px-6 py-4 bg-white border-b border-gray-100 flex-row items-center justify-between">
        <View className="flex-row items-center gap-4">
          <TouchableOpacity
            onPress={() => router.back()}
            className="w-10 h-10 bg-gray-50 rounded-full items-center justify-center"
          >
            <Ionicons name="chevron-back" size={24} color="#0D0D0D" />
          </TouchableOpacity>
          <Text className="text-2xl font-bold text-text">Live Orders</Text>
        </View>
        <TouchableOpacity
          onPress={handleRefresh}
          className="w-10 h-10 bg-gray-50 rounded-full items-center justify-center"
        >
          <Ionicons name="refresh-outline" size={22} color="#FF863B" />
        </TouchableOpacity>
      </View>

      <View className="flex-row bg-white px-4 pt-2 border-b border-gray-100">
        {TABS.map((tab) => (
          <TouchableOpacity
            key={tab.key}
            onPress={() => setActiveTab(tab.key)}
            className={`flex-1 pb-4 items-center border-b-2 ${
              activeTab === tab.key ? "border-primary" : "border-transparent"
            }`}
          >
            <Text
              className={`font-bold text-sm ${
                activeTab === tab.key ? "text-primary" : "text-text-muted"
              }`}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={{ flex: 1 }} className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#FF863B" />
        </View>
      ) : (
        <ScrollView
          className="p-6"
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={["#FF863B"]}
            />
          }
        >
          {filteredOrders.length === 0 ? (
            <View className="items-center justify-center py-20">
              <Ionicons name="receipt-outline" size={64} color="#E5E7EB" />
              <Text className="text-text-muted mt-4 font-semibold">
                No orders in this queue.
              </Text>
            </View>
          ) : (
            filteredOrders.map((order) => (
              <View
                key={order.id}
                className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 mb-4"
              >
                <View className="flex-row justify-between items-start mb-4 border-b border-gray-50 pb-4">
                  <View className="flex-1 pr-3">
                    <Text className="text-lg font-bold text-text">
                      #{order.id.split("-")[0].toUpperCase()}
                    </Text>
                    <Text className="text-sm font-bold text-text mt-1">
                      {order.customerName}
                    </Text>
                    <Text className="text-xs text-text-muted mt-1">
                      {order.customerPhone} • {order.time}
                    </Text>
                    <Text className="text-xs font-semibold text-primary mt-1">
                      {order.paymentMethod === "COD" ? "Cash on Delivery" : "Paid Online"}{" "}
                      ({order.status.replace(/_/g, " ")})
                    </Text>
                  </View>
                  <Text className="text-xl font-bold text-primary">
                    ₹{order.totalAmount.toFixed(2)}
                  </Text>
                </View>

                <View className="mb-4">
                  {order.items.map((item: any, idx: number) => (
                    <View key={idx} className="mb-1">
                      <Text className="text-base text-text">
                        <Text className="font-bold">{item.qty}x</Text>{" "}
                        {item.name}
                      </Text>
                      {!!item.instructions && (
                        <Text className="text-xs text-primary italic ml-4">
                          Note: {item.instructions}
                        </Text>
                      )}
                    </View>
                  ))}
                </View>

                <View className="mb-6 pt-4 border-t border-gray-50">
                  <Text className="text-xs font-bold text-text-muted uppercase tracking-wider mb-1">
                    Delivery Address
                  </Text>
                  <Text className="text-sm text-text leading-5">
                    {order.address}
                  </Text>
                </View>

                {(order.status === "PENDING" || order.status === "ACCEPTED") && (
                  <View className="flex-row gap-3">
                    <TouchableOpacity
                      onPress={() => confirmRejectOrder(order.id)}
                      className="flex-1 bg-red-50 py-3 rounded-xl items-center"
                    >
                      <Text className="text-red-600 font-bold">Reject</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => updateOrderStatus(order.id, "PREPARING")}
                      className="flex-2 bg-primary py-3 rounded-xl items-center"
                    >
                      <Text className="text-white font-bold">
                        Accept &amp; Prep
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                {order.status === "PREPARING" && (
                  <TouchableOpacity
                    onPress={() =>
                      updateOrderStatus(order.id, "OUT_FOR_DELIVERY")
                    }
                    className="w-full bg-green-500 py-3 rounded-xl items-center"
                  >
                    <Text className="text-white font-bold">
                      Mark as Out for Delivery
                    </Text>
                  </TouchableOpacity>
                )}

                {order.status === "OUT_FOR_DELIVERY" && (
                  <TouchableOpacity
                    onPress={() => updateOrderStatus(order.id, "DELIVERED")}
                    className="w-full bg-primary py-3 rounded-xl items-center"
                  >
                    <Text className="text-white font-bold">
                      Mark as Delivered
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            ))
          )}
          <View className="h-10" />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
