import { Ionicons } from "@expo/vector-icons";
import axios from "axios";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  FlatList,
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import BackButton from "../../src/components/BackButton";

interface OrderItem {
  id: string;
  rawId: string;
  restaurant: string;
  status: string;
  rawStatus: string;
  isOngoing: boolean;
  total: number;
  paymentMethod?: string;
  paymentStatus?: string;
  date: string;
  items: number;
  itemNames: string;
}

interface OrderDetailsPayload {
  id: string;
  status: string;
  subTotal: number;
  deliveryFee: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  restaurant?: { name: string };
  address?: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
  };
  items: {
    id: string;
    quantity: number;
    priceAtBuy: number;
    instructions?: string | null;
    menuItem?: { name: string };
  }[];
}

const baseUrl = process.env.EXPO_PUBLIC_API_URL;
const ITEMS_PER_PAGE = 10;

export default function OrdersScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ fromCheckout?: string }>();
  const isFromCheckout = params.fromCheckout === "true";
  const [activeTab, setActiveTab] = useState<"ongoing" | "history">("ongoing");

  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [page, setPage] = useState<number>(1);
  const [hasMore, setHasMore] = useState<boolean>(true);

  const [loading, setLoading] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [requiresLogin, setRequiresLogin] = useState<boolean>(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const [detailsModalVisible, setDetailsModalVisible] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [selectedOrderDetails, setSelectedOrderDetails] =
    useState<OrderDetailsPayload | null>(null);

  const [ratingOrderId, setRatingOrderId] = useState<string | null>(null);
  const [selectedStars, setSelectedStars] = useState<number>(5);

  const requestGenRef = useRef(0);
  const hasOrdersRef = useRef(false);
  hasOrdersRef.current = orders.length > 0;

  const handleBack = useCallback(() => {
    if (isFromCheckout) {
      router.replace("/(customer)/menu");
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(customer)/menu");
    }
  }, [isFromCheckout, router]);

  useFocusEffect(
    useCallback(() => {
      if (!isFromCheckout) return;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        handleBack();
        return true;
      });
      return () => sub.remove();
    }, [isFromCheckout, handleBack])
  );

  const fetchOrders = useCallback(
    async (
      tab: "ongoing" | "history",
      targetPage: number,
      isRefresh = false,
      silent = false
    ) => {
      const gen = ++requestGenRef.current;
      try {
        if (isRefresh) {
          setRefreshing(true);
        } else if (targetPage === 1 && !silent) {
          setLoading(true);
        } else if (targetPage > 1) {
          setLoadingMore(true);
        }
        setError(null);
        setRequiresLogin(false);

        if (!baseUrl) throw new Error("EXPO_PUBLIC_API_URL is missing");
        const token = await SecureStore.getItemAsync("auth_token");
        if (!token) {
          if (gen === requestGenRef.current) {
            setRequiresLogin(true);
            setOrders([]);
            setError("Please log in to view your orders.");
          }
          return;
        }

        const response = await axios.get<{
          success: boolean;
          orders: OrderItem[];
          hasMore: boolean;
        }>(`${baseUrl}/order/customer-order`, {
          params: { type: tab, page: targetPage, limit: ITEMS_PER_PAGE },
          headers: { Authorization: `Bearer ${token}` },
        });

        if (gen !== requestGenRef.current) return;

        if (response.data?.success && Array.isArray(response.data.orders)) {
          setOrders((prev) =>
            targetPage === 1
              ? response.data.orders
              : [...prev, ...response.data.orders]
          );
          setHasMore(response.data.hasMore);
          setPage(targetPage);
        }
      } catch (err: any) {
        if (gen !== requestGenRef.current) return;
        console.error("Fetch Orders Error:", err);
        if (err?.response?.status === 401) {
          await SecureStore.deleteItemAsync("auth_token");
          setRequiresLogin(true);
          setError("Your session has expired. Please log in again.");
        } else {
          setError(
            err.response?.data?.message || "Could not retrieve order details."
          );
        }
      } finally {
        if (gen === requestGenRef.current) {
          setLoading(false);
          setLoadingMore(false);
          setRefreshing(false);
        }
      }
    },
    []
  );

  useFocusEffect(
    useCallback(() => {
      setPage(1);
      setHasMore(true);
      fetchOrders(activeTab, 1, false, hasOrdersRef.current);
    }, [activeTab, fetchOrders])
  );

  const handleTabSwitch = (tabId: "ongoing" | "history") => {
    setPage(1);
    setOrders([]);
    setHasMore(true);
    setActiveTab(tabId);
  };

  const handleRefresh = () => {
    fetchOrders(activeTab, 1, true);
  };

  const handleLoadMore = () => {
    if (!loadingMore && hasMore && !loading) {
      fetchOrders(activeTab, page + 1, false);
    }
  };

  const handleCancelOrder = (order: OrderItem) => {
    Alert.alert(
      "Cancel Order",
      `Are you sure you want to cancel order ${order.id} from ${order.restaurant}?`,
      [
        { text: "Keep Order", style: "cancel" },
        {
          text: "Cancel Order",
          style: "destructive",
          onPress: async () => {
            try {
              setCancellingId(order.rawId);
              const token = await SecureStore.getItemAsync("auth_token");
              await axios.patch(
                `${baseUrl}/order/${order.rawId}/cancel`,
                {},
                { headers: { Authorization: `Bearer ${token}` } }
              );
              Alert.alert("Order Cancelled", "Your order has been cancelled.");
              fetchOrders(activeTab, 1, true);
            } catch (err: any) {
              Alert.alert(
                "Cannot Cancel",
                err?.response?.data?.message || "Failed to cancel order."
              );
            } finally {
              setCancellingId(null);
            }
          },
        },
      ]
    );
  };

  const handleOpenDetails = async (orderId: string) => {
    setDetailsModalVisible(true);
    setDetailsLoading(true);
    setSelectedOrderDetails(null);
    try {
      const token = await SecureStore.getItemAsync("auth_token");
      const res = await axios.get<{ orderDetails: OrderDetailsPayload }>(
        `${baseUrl}/order/${orderId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setSelectedOrderDetails(res.data.orderDetails);
    } catch (err: any) {
      Alert.alert(
        "Error",
        err?.response?.data?.message || "Could not load order details."
      );
      setDetailsModalVisible(false);
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleSubmitRating = () => {
    setRatingOrderId(null);
    Alert.alert(
      "Thank You!",
      `You rated this order ${selectedStars} star${selectedStars > 1 ? "s" : ""}.`
    );
  };

  const renderHeader = () => (
    <View className="pt-4 mb-4">
      <View className="flex-row justify-between items-center">
        <Text className="text-3xl font-bold text-text">My Orders</Text>
        <TouchableOpacity
          onPress={handleRefresh}
          disabled={refreshing}
          className={`p-2 rounded-full bg-gray-100 border border-gray-200 ${refreshing ? "opacity-50" : ""}`}
        >
          <Ionicons name="refresh-outline" size={24} color="#FF863B" />
        </TouchableOpacity>
      </View>

      <View className="mt-4 flex-row rounded-full bg-gray-100 p-2">
        {(["ongoing", "history"] as const).map((tabId) => (
          <TouchableOpacity
            key={tabId}
            onPress={() => handleTabSwitch(tabId)}
            className={`flex-1 rounded-full px-4 py-3 items-center ${
              activeTab === tabId ? "bg-white shadow-sm" : "bg-transparent"
            }`}
          >
            <Text
              className={`font-semibold capitalize ${activeTab === tabId ? "text-text" : "text-text-muted"}`}
            >
              {tabId}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const renderFooter = () => {
    if (!loadingMore) return <View className="h-10" />;
    return (
      <View className="py-4 items-center">
        <ActivityIndicator size="small" color="#FF863B" />
      </View>
    );
  };

  const renderOrderItem = ({ item }: { item: OrderItem }) => {
    const canCancel =
      item.rawStatus === "PENDING" || item.rawStatus === "ACCEPTED";
    const isDelivered = item.rawStatus === "DELIVERED";

    return (
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => handleOpenDetails(item.rawId)}
        className="rounded-[28px] bg-white p-5 shadow-sm border border-gray-100 mb-4 mx-0.5"
      >
        <View className="flex-row justify-between items-start mb-2">
          <View className="flex-1 pr-2">
            <Text className="text-base font-bold text-text" numberOfLines={1}>
              {item.restaurant}
            </Text>
            <Text className="text-xs text-text-muted mt-1">{item.date}</Text>
          </View>
          <Text
            className={`text-sm font-bold ${
              item.rawStatus === "CANCELLED"
                ? "text-red-500"
                : isDelivered
                ? "text-green-600"
                : "text-primary"
            }`}
          >
            {item.status}
          </Text>
        </View>

        <View className="mb-4">
          <Text className="text-sm text-gray-600" numberOfLines={2}>
            {item.itemNames || `${item.items} items`}
          </Text>
        </View>

        <View className="flex-row justify-between items-center py-3 border-t border-gray-100">
          <Text className="text-sm text-text-muted font-mono">
            {item.id} • {item.paymentMethod === "COD" ? "COD" : "Online"}
          </Text>
          <Text className="text-base font-bold text-text">
            ₹{item.total.toFixed(2)}
          </Text>
        </View>

        {canCancel && (
          <View className="mt-2">
            <TouchableOpacity
              disabled={cancellingId === item.rawId}
              onPress={() => handleCancelOrder(item)}
              className="w-full rounded-3xl border border-red-200 bg-red-50 px-4 py-3 items-center"
            >
              <Text className="text-sm font-semibold text-red-600">
                {cancellingId === item.rawId ? "Cancelling..." : "Cancel Order"}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {isDelivered && (
          <View className="mt-2">
            <TouchableOpacity
              onPress={() => {
                setSelectedStars(5);
                setRatingOrderId(item.rawId);
              }}
              className="w-full rounded-3xl border border-primary bg-primary/10 px-4 py-3 items-center"
            >
              <Text className="text-sm font-semibold text-primary">
                Rate Order
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1 }} className="flex-1 bg-bg" edges={["top"]}>
      <View className="px-6 pt-2 flex-row items-center justify-between">
        <BackButton onPress={handleBack} />
        <TouchableOpacity
          onPress={() => router.replace("/(customer)/menu")}
          className="px-4 py-2 rounded-full bg-white border border-gray-100 shadow-sm"
        >
          <Text className="text-xs font-bold text-primary uppercase">Menu</Text>
        </TouchableOpacity>
      </View>

      {loading && page === 1 ? (
        <View style={{ flex: 1 }} className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#FF863B" />
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.rawId}
          renderItem={renderOrderItem}
          ListHeaderComponent={renderHeader}
          ListFooterComponent={renderFooter}
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.1}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={["#FF863B"]}
            />
          }
          ListEmptyComponent={
            error ? (
              <View className="bg-red-50 border border-red-100 rounded-2xl p-5 mt-4 items-center">
                <View className="flex-row items-center gap-2 mb-3">
                  <Ionicons name="alert-circle" size={20} color="#EF4444" />
                  <Text className="text-red-700 font-semibold text-sm flex-1">
                    {error}
                  </Text>
                </View>
                {requiresLogin && (
                  <TouchableOpacity
                    onPress={() => router.replace("/(auth)/login")}
                    className="bg-primary px-6 py-2.5 rounded-full"
                  >
                    <Text className="text-white font-bold text-sm">
                      Log in to continue
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              <View className="py-20 items-center justify-center">
                <Ionicons name="receipt-outline" size={56} color="#D1D5DB" />
                <Text className="text-gray-400 font-semibold text-base mt-3">
                  No {activeTab} records found.
                </Text>
              </View>
            )
          }
        />
      )}

      {/* Order Details Modal */}
      <Modal
        visible={detailsModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setDetailsModalVisible(false)}
      >
        <View className="flex-1 justify-end bg-black/50">
          <View className="bg-white rounded-t-[36px] p-6 max-h-[85%]">
            <View className="flex-row items-center justify-between mb-4">
              <Text className="text-xl font-bold text-text">Order Details</Text>
              <TouchableOpacity
                onPress={() => setDetailsModalVisible(false)}
                className="w-8 h-8 rounded-full bg-gray-100 items-center justify-center"
              >
                <Ionicons name="close" size={20} color="#4B5563" />
              </TouchableOpacity>
            </View>

            {detailsLoading || !selectedOrderDetails ? (
              <ActivityIndicator
                size="large"
                color="#FF863B"
                className="py-12"
              />
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text className="text-lg font-bold text-text">
                  {selectedOrderDetails.restaurant?.name || "Restaurant"}
                </Text>
                <Text className="text-xs text-primary font-bold uppercase mt-1 mb-4">
                  {selectedOrderDetails.status.replace(/_/g, " ")} •{" "}
                  {selectedOrderDetails.paymentMethod} (
                  {selectedOrderDetails.paymentStatus})
                </Text>

                {selectedOrderDetails.address && (
                  <View className="bg-gray-50 rounded-2xl p-4 mb-4">
                    <Text className="text-xs font-bold text-text-muted uppercase mb-1">
                      Delivered To
                    </Text>
                    <Text className="text-sm text-text">
                      {selectedOrderDetails.address.street},{" "}
                      {selectedOrderDetails.address.city},{" "}
                      {selectedOrderDetails.address.state} -{" "}
                      {selectedOrderDetails.address.zipCode}
                    </Text>
                  </View>
                )}

                <View className="border-t border-b border-gray-100 py-3 mb-4">
                  {selectedOrderDetails.items.map((item) => (
                    <View key={item.id} className="mb-2">
                      <View className="flex-row justify-between">
                        <Text className="text-sm font-semibold text-text">
                          {item.quantity}x {item.menuItem?.name || "Item"}
                        </Text>
                        <Text className="text-sm font-semibold text-text">
                          ₹{(item.priceAtBuy * item.quantity).toFixed(2)}
                        </Text>
                      </View>
                      {!!item.instructions && (
                        <Text className="text-xs text-primary italic">
                          Note: {item.instructions}
                        </Text>
                      )}
                    </View>
                  ))}
                </View>

                <View className="space-y-1.5 mb-6">
                  <View className="flex-row justify-between">
                    <Text className="text-sm text-text-muted">Subtotal</Text>
                    <Text className="text-sm text-text">
                      ₹{selectedOrderDetails.subTotal.toFixed(2)}
                    </Text>
                  </View>
                  <View className="flex-row justify-between">
                    <Text className="text-sm text-text-muted">
                      Delivery Fee
                    </Text>
                    <Text className="text-sm text-text">
                      ₹{selectedOrderDetails.deliveryFee.toFixed(2)}
                    </Text>
                  </View>
                  <View className="flex-row justify-between">
                    <Text className="text-sm text-text-muted">GST Tax</Text>
                    <Text className="text-sm text-text">
                      ₹{selectedOrderDetails.taxAmount.toFixed(2)}
                    </Text>
                  </View>
                  <View className="flex-row justify-between pt-2 border-t border-gray-100">
                    <Text className="text-base font-bold text-text">Total</Text>
                    <Text className="text-base font-bold text-primary">
                      ₹{selectedOrderDetails.totalAmount.toFixed(2)}
                    </Text>
                  </View>
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Rating Modal */}
      <Modal
        visible={Boolean(ratingOrderId)}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setRatingOrderId(null)}
      >
        <View className="flex-1 justify-center items-center bg-black/50 px-6">
          <View className="w-full bg-white rounded-3xl p-6 items-center">
            <Text className="text-xl font-bold text-text mb-2">
              Rate Your Order
            </Text>
            <Text className="text-sm text-text-muted mb-5">
              How was the food and delivery?
            </Text>
            <View className="flex-row gap-3 mb-6">
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity
                  key={star}
                  onPress={() => setSelectedStars(star)}
                >
                  <Ionicons
                    name={star <= selectedStars ? "star" : "star-outline"}
                    size={34}
                    color="#FF863B"
                  />
                </TouchableOpacity>
              ))}
            </View>
            <View className="flex-row gap-3 w-full">
              <TouchableOpacity
                onPress={() => setRatingOrderId(null)}
                className="flex-1 bg-gray-100 py-3.5 rounded-2xl items-center"
              >
                <Text className="font-bold text-text-muted">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSubmitRating}
                className="flex-1 bg-primary py-3.5 rounded-2xl items-center"
              >
                <Text className="font-bold text-white">Submit</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
