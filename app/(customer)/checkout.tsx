import { useRazorpay } from "@codearcade/expo-razorpay";
import { Ionicons } from "@expo/vector-icons";
import axios from "axios";
import { useFocusEffect, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useCallback, useState } from "react";
import { Alert, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import BackButton from "../../src/components/BackButton";
import PrimaryButton from "../../src/components/PrimaryButton";
import { useCart } from "../../src/contexts/CartContext";

const PAYMENT_METHODS = [
  { id: "upi", title: "UPI (GPay/PhonePe)", icon: "flash-outline" as const },
  { id: "card", title: "Credit/Debit Card", icon: "card-outline" as const },
  { id: "cash", title: "Cash on Delivery", icon: "cash-outline" as const },
];

interface ActiveAddress {
  id: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
  label?: string | null;
}

export default function CheckoutScreen() {
  const router = useRouter();
  const { cartItems, clearCart } = useCart();
  const { openCheckout, RazorpayUI } = useRazorpay();

  const [method, setMethod] = useState("upi");
  const [isProcessing, setIsProcessing] = useState(false);

  const [addressId, setAddressId] = useState<string | null>(null);
  const [activeAddressText, setActiveAddressText] = useState<string>("");
  const [loadingAddress, setLoadingAddress] = useState(true);
  const [priceError, setPriceError] = useState<string | null>(null);
  const [userPrefill, setUserPrefill] = useState({
    name: "Customer",
    contact: "",
  });

  const [breakdown, setBreakdown] = useState({
    subTotal: 0,
    deliveryFee: 0,
    taxAmount: 0,
    totalAmount: 0,
  });

  const API_URL = process.env.EXPO_PUBLIC_API_URL;

  useFocusEffect(
    useCallback(() => {
      const fetchSavedAddressAndPrice = async () => {
        setLoadingAddress(true);
        setPriceError(null);
        try {
          const token = await SecureStore.getItemAsync("auth_token");
          if (!token) {
            setAddressId(null);
            setPriceError("Please log in to complete checkout.");
            return;
          }

          const [addressRes, userRes] = await Promise.all([
            axios.get(`${API_URL}/user/addresses/default`, {
              headers: { Authorization: `Bearer ${token}` },
            }),
            axios.get(`${API_URL}/user/me`, {
              headers: { Authorization: `Bearer ${token}` },
            }),
          ]);

          if (userRes.data) {
            setUserPrefill({
              name: userRes.data.name || "Customer",
              contact: userRes.data.phone || "",
            });
          }

          const activeAddress: ActiveAddress | null = addressRes.data;

          if (activeAddress && activeAddress.id) {
            setAddressId(activeAddress.id);
            setActiveAddressText(
              `${activeAddress.label ? `${activeAddress.label}: ` : ""}${activeAddress.street}, ${activeAddress.city}, ${activeAddress.state} - ${activeAddress.zipCode}`
            );

            if (cartItems.length > 0) {
              const formattedItems = cartItems.map((item) => ({
                menuItemId: item.id,
                quantity: Number(item.quantity),
                ...(item.instructions
                  ? { instructions: item.instructions }
                  : {}),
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

              setBreakdown(priceRes.data.breakdown);
            }
          } else {
            setAddressId(null);
            setActiveAddressText("");
          }
        } catch (error: any) {
          console.error("Could not fetch active address or price:", error);
          if (error?.response?.status === 401) {
            await SecureStore.deleteItemAsync("auth_token");
            setPriceError("Your session has expired. Please log in again.");
          } else {
            setPriceError(
              error?.response?.data?.message ||
                "Failed to calculate delivery pricing for this address."
            );
          }
        } finally {
          setLoadingAddress(false);
        }
      };

      fetchSavedAddressAndPrice();
    }, [API_URL, cartItems])
  );

  const verifyOnlinePayment = async (
    token: string,
    payload: {
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
      database_order_id: string;
    }
  ) => {
    try {
      const verificationResponse = await axios.post(
        `${API_URL}/order/verify-payment`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (verificationResponse.data?.success) {
        clearCart();
        router.replace("/(customer)/success");
      } else {
        Alert.alert(
          "Verification Issue",
          verificationResponse.data?.message ||
            "Payment could not be confirmed. Please retry verification.",
          [
            {
              text: "Retry",
              onPress: () => verifyOnlinePayment(token, payload),
            },
            { text: "Cancel", style: "cancel" },
          ]
        );
      }
    } catch (verifyErr: any) {
      console.error(
        "Verification Error:",
        verifyErr?.response?.data || verifyErr
      );
      Alert.alert(
        "Payment Verification Error",
        "Your payment may have been captured, but verification failed due to a network or server issue.",
        [
          {
            text: "Retry Verification",
            onPress: () => verifyOnlinePayment(token, payload),
          },
          { text: "Close", style: "cancel" },
        ]
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePayAndConfirm = async () => {
    if (cartItems.length === 0) {
      Alert.alert(
        "Empty Cart",
        "Please add items to your cart before checking out."
      );
      return;
    }

    if (!addressId) {
      Alert.alert(
        "Missing Address",
        "Please add a delivery address before placing an order."
      );
      return;
    }

    if (priceError) {
      Alert.alert("Delivery Unavailable", priceError);
      return;
    }

    setIsProcessing(true);

    try {
      const token = await SecureStore.getItemAsync("auth_token");
      if (!token) {
        Alert.alert("Session Expired", "Please log in again.");
        router.replace("/(auth)/login");
        setIsProcessing(false);
        return;
      }

      const formattedItems = cartItems.map((item) => ({
        menuItemId: item.id,
        quantity: Number(item.quantity),
        ...(item.instructions ? { instructions: item.instructions } : {}),
      }));

      const paymentMethod = method === "cash" ? "COD" : "ONLINE";

      const orderPayload = {
        restaurantId: cartItems[0].restaurantId,
        addressId,
        paymentMethod,
        items: formattedItems,
      };

      const orderResponse = await axios.post(
        `${API_URL}/order/place-order`,
        orderPayload,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (paymentMethod === "COD") {
        clearCart();
        setIsProcessing(false);
        router.replace("/(customer)/success");
        return;
      }

      const { order, paymentDetails } = orderResponse.data;

      const checkoutOptions: any = {
        key: process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID!,
        amount: paymentDetails.amount,
        currency: paymentDetails.currency,
        order_id: paymentDetails.razorpayOrderId,
        name: "MistBlew Delivery",
        description: "Order Payment",
        theme: { color: "#FF863B" },
        prefill: {
          name: userPrefill.name,
          contact: userPrefill.contact,
        },
      };

      if (method === "upi") {
        checkoutOptions.method = "upi";
      }

      openCheckout(checkoutOptions, {
        onSuccess: async (data) => {
          await verifyOnlinePayment(token, {
            razorpay_order_id: data.razorpay_order_id,
            razorpay_payment_id: data.razorpay_payment_id,
            razorpay_signature: data.razorpay_signature,
            database_order_id: order.id,
          });
        },
        onFailure: async (error: any) => {
          setIsProcessing(false);
          try {
            await axios.post(
              `${API_URL}/order/${order.id}/payment-failed`,
              {},
              { headers: { Authorization: `Bearer ${token}` } }
            );
          } catch {
            // Non-blocking cleanup
          }
          const errorMessage =
            error?.description ||
            error?.message ||
            "User closed payment window.";
          Alert.alert("Transaction Aborted", errorMessage);
        },
      });
    } catch (err: any) {
      if (err.response && err.response.data) {
        let errorMsg =
          err.response.data.message || "Invalid data sent to server";
        if (err.response.data.errors && err.response.data.errors.length > 0) {
          errorMsg = err.response.data.errors[0].message;
        }
        Alert.alert("Validation Error", errorMsg);
      } else {
        console.error("Payment initialization failure:", err);
        Alert.alert("Checkout Error", "Failed to create your order session.");
      }
      setIsProcessing(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1 }} className="flex-1 bg-bg" edges={["top"]}>
      <View className="px-6 pt-4 flex-row items-center justify-between">
        <BackButton />
        <Text className="text-base font-bold text-primary">
          Payment Methods
        </Text>
        <View className="w-12" />
      </View>

      <ScrollView className="px-6 pt-6" showsVerticalScrollIndicator={false}>
        <View className="rounded-[32px] bg-white p-5 shadow-sm border border-gray-100 mb-6">
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-base font-semibold text-text">
              Delivering to
            </Text>
            <TouchableOpacity
              onPress={() =>
                router.push({
                  pathname: "/(customer)/addresses",
                  params: { selectable: "true" },
                })
              }
            >
              <Text className="text-sm font-bold text-primary">Change</Text>
            </TouchableOpacity>
          </View>
          <Text className="text-sm text-text-muted leading-5">
            {loadingAddress
              ? "Loading delivery address..."
              : activeAddressText || "No delivery address selected"}
          </Text>
        </View>

        <View className="rounded-[32px] bg-white p-5 shadow-sm border border-gray-100">
          <Text className="text-base font-semibold text-text mb-4">
            Select payment method
          </Text>
          <View className="flex-col gap-3">
            {PAYMENT_METHODS.map((option) => (
              <TouchableOpacity
                key={option.id}
                onPress={() => setMethod(option.id)}
                className={`w-full rounded-2xl px-5 py-4 border flex-row items-center justify-between ${
                  method === option.id
                    ? "border-primary bg-primary/5"
                    : "border-gray-200 bg-gray-50"
                }`}
              >
                <View className="flex-row items-center gap-4">
                  <View
                    className={`w-10 h-10 rounded-full items-center justify-center ${
                      method === option.id ? "bg-primary/20" : "bg-gray-200"
                    }`}
                  >
                    <Ionicons
                      name={option.icon}
                      size={20}
                      color={method === option.id ? "#FF863B" : "#4B5563"}
                    />
                  </View>
                  <Text
                    className={`text-base font-bold ${
                      method === option.id ? "text-primary" : "text-text"
                    }`}
                  >
                    {option.title}
                  </Text>
                </View>

                <View
                  className={`w-5 h-5 rounded-full border items-center justify-center ${
                    method === option.id ? "border-primary" : "border-gray-400"
                  }`}
                >
                  {method === option.id && (
                    <View className="w-2.5 h-2.5 rounded-full bg-primary" />
                  )}
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View className="mt-6 rounded-[32px] bg-white p-5 shadow-sm border border-gray-100 items-center justify-center p-6">
          <Ionicons
            name={
              method === "upi"
                ? "logo-android"
                : method === "card"
                ? "card"
                : "cash"
            }
            size={36}
            color="#9CA3AF"
          />
          <Text className="mt-3 text-sm text-text-muted text-center leading-5">
            {method === "upi"
              ? "Clicking Pay will launch an instant drawer showing installed UPI utility apps on this phone."
              : method === "card"
              ? "Pay securely using credit card networks, debit accounts, or saved international token systems."
              : "Pay directly with cash when your delivery agent drops off your order."}
          </Text>
        </View>

        {!addressId && !loadingAddress && (
          <View className="mt-6 bg-red-50 border border-red-200 p-4 rounded-2xl flex-row items-center gap-3">
            <Ionicons name="warning-outline" size={20} color="#EF4444" />
            <Text className="text-red-600 font-medium flex-1 text-sm">
              No delivery address found. Please add an address to continue.
            </Text>
          </View>
        )}

        {priceError && !loadingAddress && (
          <View className="mt-6 bg-red-50 border border-red-200 p-4 rounded-2xl flex-row items-center gap-3">
            <Ionicons name="warning-outline" size={20} color="#EF4444" />
            <Text className="text-red-600 font-medium flex-1 text-sm">
              {priceError}
            </Text>
          </View>
        )}
      </ScrollView>

      <View className="border-t border-gray-100 bg-white px-6 pt-5 pb-10">
        <View className="mb-4 space-y-2">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm text-text-muted">Subtotal</Text>
            <Text className="text-sm text-text">
              ₹{breakdown.subTotal.toFixed(2)}
            </Text>
          </View>
          <View className="flex-row items-center justify-between">
            <Text className="text-sm text-text-muted">Delivery Fee</Text>
            <Text className="text-sm text-text">
              ₹{breakdown.deliveryFee.toFixed(2)}
            </Text>
          </View>
          <View className="flex-row items-center justify-between">
            <Text className="text-sm text-text-muted">Tax</Text>
            <Text className="text-sm text-text">
              ₹{breakdown.taxAmount.toFixed(2)}
            </Text>
          </View>
          <View className="h-px bg-gray-200 my-2" />
          <View className="flex-row items-center justify-between">
            <Text className="text-sm font-semibold text-text-muted">
              Total Bill Amount
            </Text>
            <Text className="text-2xl font-bold text-text">
              ₹{breakdown.totalAmount.toFixed(2)}
            </Text>
          </View>
        </View>
        <PrimaryButton
          title={
            loadingAddress
              ? "Loading..."
              : isProcessing
              ? "Processing..."
              : method === "cash"
              ? "Place COD Order"
              : "Pay & confirm"
          }
          onPress={handlePayAndConfirm}
          disabled={
            isProcessing || loadingAddress || !addressId || Boolean(priceError)
          }
        />
      </View>

      {RazorpayUI}
    </SafeAreaView>
  );
}
