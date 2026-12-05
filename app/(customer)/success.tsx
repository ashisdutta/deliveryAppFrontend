import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback } from "react";
import { BackHandler, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import PrimaryButton from "../../src/components/PrimaryButton";

export default function SuccessScreen() {
  const router = useRouter();

  const goToMenu = useCallback(() => {
    router.replace("/(customer)/menu");
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        goToMenu();
        return true;
      });
      return () => sub.remove();
    }, [goToMenu])
  );

  return (
    <SafeAreaView style={{ flex: 1 }} className="flex-1 bg-[#fff8f1] px-6">
      <View style={{ flex: 1 }} className="flex-1 items-center justify-center">
        <View className="w-full">
          <View className="items-center">
            <View className="items-center justify-center rounded-full bg-orange-100 w-52 h-52 shadow-md">
              <View className="items-center justify-center rounded-[28px] bg-white w-36 h-36 shadow-sm">
                <Text className="text-7xl">💰</Text>
              </View>
            </View>

            <Text className="mt-10 text-3xl font-bold text-text text-center">
              Congratulations!
            </Text>
            <Text className="mt-4 text-center text-base text-text-muted leading-7 px-4">
              You successfully made a payment, enjoy our service!
            </Text>
          </View>

          <View className="mt-12 mx-6">
            <PrimaryButton
              title="Track order"
              onPress={() =>
                router.replace({
                  pathname: "/(customer)/orders",
                  params: { fromCheckout: "true" },
                })
              }
            />
            <TouchableOpacity
              onPress={goToMenu}
              className="mt-4 h-14 rounded-3xl items-center justify-center bg-white border border-gray-200"
            >
              <Text className="text-base font-bold text-text">
                Back to Menu
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}
