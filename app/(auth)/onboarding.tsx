import axios from "axios";
import * as Location from "expo-location";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, Text, View } from "react-native";
import AuthLayout from "../../src/components/AuthLayout";
import FormInput from "../../src/components/FormInput";
import PrimaryButton from "../../src/components/PrimaryButton";
import { getLocationWithTimeout } from "../../src/utils/locationHelper";

interface OnboardingParams {
  phoneNumber?: string;
  token?: string;
}

export default function OnboardingScreen() {
  const params = useLocalSearchParams() as OnboardingParams;
  const router = useRouter();

  // User profile fields
  const [name, setName] = useState("");

  // Address fields
  const [street, setStreet] = useState("");
  const [apartment, setApartment] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [zipCode, setZipCode] = useState("");
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [originalGpsKey, setOriginalGpsKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [fetchingLocation, setFetchingLocation] = useState(false);

  const API_URL = process.env.EXPO_PUBLIC_API_URL;

  // Auto-fetch device location + prefill name if user already set one
  useEffect(() => {
    const loadInitialData = async () => {
      try {
        const authToken =
          params.token || (await SecureStore.getItemAsync("auth_token"));
        if (authToken && API_URL) {
          axios
            .get<{ name?: string | null }>(`${API_URL}/user/me`, {
              headers: { Authorization: `Bearer ${authToken}` },
            })
            .then((res) => {
              if (res.data?.name) setName(res.data.name);
            })
            .catch(() => {});
        }
      } catch {
        // Ignore
      }

      try {
        setFetchingLocation(true);

        const { status } = await Location.requestForegroundPermissionsAsync();

        if (status !== "granted") {
          Alert.alert(
            "Location Permission",
            "Location access was denied. Please enter your address details below."
          );
          return;
        }

        const currentPosition = await getLocationWithTimeout(4000);

        if (!currentPosition) {
          return;
        }

        const lat = currentPosition.coords.latitude;
        const lng = currentPosition.coords.longitude;
        setLatitude(lat);
        setLongitude(lng);

        const geocodeResults = await Location.reverseGeocodeAsync({
          latitude: lat,
          longitude: lng,
        });

        if (geocodeResults.length > 0) {
          const place = geocodeResults[0];
          const detectedStreet = [place.name, place.street]
            .filter(Boolean)
            .join(", ");
          const detectedCity =
            place.city || place.subregion || place.district || "";
          const detectedState = place.region || "";
          const detectedZip = place.postalCode || "";

          if (detectedStreet) setStreet(detectedStreet);
          if (detectedCity) setCity(detectedCity);
          if (detectedState) setState(detectedState);
          if (detectedZip) setZipCode(detectedZip);

          setOriginalGpsKey(
            `${detectedStreet}|${detectedCity}|${detectedState}|${detectedZip}`
              .toLowerCase()
              .trim()
          );
        }
      } catch (err) {
        console.warn("Location auto-fetch unavailable:", err);
      } finally {
        setFetchingLocation(false);
      }
    };

    loadInitialData();
  }, [API_URL, params.token]);

  const resolveCoordinates = async (): Promise<{ lat: number; lng: number }> => {
    const currentKey = `${street.trim()}|${city.trim()}|${state.trim()}|${zipCode.trim()}`
      .toLowerCase()
      .trim();

    if (
      latitude !== null &&
      longitude !== null &&
      originalGpsKey.length > 0 &&
      currentKey === originalGpsKey
    ) {
      return { lat: latitude, lng: longitude };
    }

    const fullQuery = `${street.trim()}, ${city.trim()}, ${state.trim()}, ${zipCode.trim()}, India`;
    const fullResults = await Location.geocodeAsync(fullQuery);
    if (fullResults.length > 0) {
      return { lat: fullResults[0].latitude, lng: fullResults[0].longitude };
    }

    const broaderQuery = `${city.trim()}, ${state.trim()}, ${zipCode.trim()}, India`;
    const broaderResults = await Location.geocodeAsync(broaderQuery);
    if (broaderResults.length > 0) {
      return {
        lat: broaderResults[0].latitude,
        lng: broaderResults[0].longitude,
      };
    }

    throw new Error(
      "Could not pinpoint coordinates for this address. Please check your street, city, state, and zip code."
    );
  };

  const handleComplete = async () => {
    if (name.trim().length < 2) {
      Alert.alert(
        "Validation Error",
        "Please enter your full name (at least 2 characters)."
      );
      return;
    }

    if (!street.trim() || !city.trim() || !state.trim() || !zipCode.trim()) {
      Alert.alert(
        "Validation Error",
        "Please fill in street address, city, state, and zip code."
      );
      return;
    }

    setLoading(true);
    try {
      const authToken =
        params.token || (await SecureStore.getItemAsync("auth_token"));
      if (!authToken) {
        Alert.alert("Session Expired", "Please log in again.");
        router.replace("/(auth)/login");
        return;
      }

      const coords = await resolveCoordinates();

      const formattedStreet = apartment.trim()
        ? `Apt ${apartment.trim()}, ${street.trim()}`
        : street.trim();

      // 1. Save user's name so profile completion persists
      await axios.put(
        `${API_URL}/user/update`,
        { name: name.trim() },
        {
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        }
      );

      // 2. Save initial default address
      const addressResponse = await axios.post(
        `${API_URL}/user/address`,
        {
          street: formattedStreet,
          city: city.trim(),
          state: state.trim(),
          zipCode: zipCode.trim(),
          country: "India",
          latitude: coords.lat,
          longitude: coords.lng,
          label: "Home",
          isDefault: true,
        },
        {
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        }
      );

      if (addressResponse.status === 201 || addressResponse.data.success) {
        router.replace("/(customer)/menu");
      }
    } catch (error: any) {
      console.error(
        "Onboarding Completion Error:",
        error.response?.data || error.message
      );
      Alert.alert(
        "Error",
        error.response?.data?.message ||
          error.response?.data?.errors?._errors?.[0] ||
          error.message ||
          "Failed to complete profile setup"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleBack = async () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      await SecureStore.deleteItemAsync("auth_token");
      router.replace("/(auth)/login");
    }
  };

  return (
    <AuthLayout
      title="Welcome!"
      subtitle="Complete your profile to get started with amazing food delivery."
      onBack={handleBack}
    >
      <ScrollView showsVerticalScrollIndicator={false} className="flex-1">
        {/* User Profile Section */}
        {fetchingLocation && (
          <View className="mt-4 bg-primary/10 rounded-2xl p-3 flex-row items-center gap-3">
            <ActivityIndicator size="small" color="#FF863B" />
            <Text className="text-primary font-medium text-sm">
              Detecting your location...
            </Text>
          </View>
        )}
        <Text className="mt-6 text-lg font-semibold text-text">Personal Info</Text>
        <FormInput
          label="Full Name"
          placeholder="Enter your full name"
          value={name}
          onChangeText={setName}
          editable={!loading}
        />

        {/* Address Section */}
        <Text className="mt-8 text-lg font-semibold text-text">Address</Text>
        <FormInput
          label="Street Address"
          placeholder="Enter your street address"
          value={street}
          onChangeText={setStreet}
          editable={!loading}
        />

        <FormInput
          label="Apartment/Suite (Optional)"
          placeholder="Apt, Suite, Floor, etc."
          value={apartment}
          onChangeText={setApartment}
          editable={!loading}
        />

        <View className="flex-row gap-4">
          <View className="flex-1">
            <FormInput
              label="City"
              placeholder="City"
              value={city}
              onChangeText={setCity}
              editable={!loading}
            />
          </View>
          <View className="flex-1">
            <FormInput
              label="State"
              placeholder="State"
              value={state}
              onChangeText={setState}
              editable={!loading}
            />
          </View>
        </View>

        <FormInput
          label="Zip Code"
          placeholder="Enter zip code"
          value={zipCode}
          onChangeText={setZipCode}
          keyboardType="numeric"
          editable={!loading}
        />

        <View className="mt-8 mb-4">
          {loading ? (
            <ActivityIndicator size="large" color="#FF863B" />
          ) : (
            <PrimaryButton
              title="Continue to Menu"
              onPress={handleComplete}
              disabled={
                name.trim().length < 2 ||
                !street.trim() ||
                !city.trim() ||
                !state.trim() ||
                !zipCode.trim() ||
                loading ||
                fetchingLocation
              }
            />
          )}
        </View>
      </ScrollView>
    </AuthLayout>
  );
}
