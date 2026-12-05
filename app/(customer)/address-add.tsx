import { Ionicons } from "@expo/vector-icons";
import axios from "axios";
import * as Location from "expo-location";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import BackButton from "../../src/components/BackButton";
import FormInput from "../../src/components/FormInput";
import PrimaryButton from "../../src/components/PrimaryButton";
import { getLocationWithTimeout } from "../../src/utils/locationHelper";

const baseUrl = process.env.EXPO_PUBLIC_API_URL;

export default function AddAddressScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    selectable?: string;
    editId?: string;
    street?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    label?: string;
  }>();

  const isEditing = Boolean(params.editId);

  const [street, setStreet] = useState(params.street || "");
  const [zipCode, setZipCode] = useState(params.zipCode || "");
  const [apartment, setApartment] = useState("");
  const [label, setLabel] = useState(
    params.label ? params.label.toLowerCase() : "home"
  );
  const [city, setCity] = useState(params.city || "");
  const [state, setState] = useState(params.state || "");

  const [originalGpsKey, setOriginalGpsKey] = useState("");

  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [fetchingLocation, setFetchingLocation] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isEditing) return;

    const getDeviceLocation = async () => {
      try {
        setFetchingLocation(true);
        setError(null);

        const { status } = await Location.requestForegroundPermissionsAsync();

        if (status !== "granted") {
          setError(
            "Location permission denied. Please enter the address manually below."
          );
          return;
        }

        const currentPosition = await getLocationWithTimeout(4000);

        if (!currentPosition) {
          setError(
            "Could not retrieve GPS location automatically. Please enter your address below."
          );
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
          const calculatedStreet = [place.name, place.street]
            .filter(Boolean)
            .join(", ");
          const calculatedCity =
            place.city || place.subregion || place.district || "";
          const calculatedState = place.region || "";
          const calculatedZip = place.postalCode || "";

          if (calculatedStreet) setStreet(calculatedStreet);
          setCity(calculatedCity);
          setState(calculatedState);
          if (calculatedZip) setZipCode(calculatedZip);

          setOriginalGpsKey(
            `${calculatedStreet}|${calculatedCity}|${calculatedState}|${calculatedZip}`
              .toLowerCase()
              .trim()
          );
        }
      } catch (err) {
        console.warn("Location auto-fetch unavailable:", err);
        setError("Could not retrieve GPS location automatically.");
      } finally {
        setFetchingLocation(false);
      }
    };

    getDeviceLocation();
  }, [isEditing]);

  const resolveCoordinates = async (): Promise<{ lat: number; lng: number }> => {
    const currentFormKey = `${street.trim()}|${city.trim()}|${state.trim()}|${zipCode.trim()}`
      .toLowerCase()
      .trim();

    if (
      latitude !== null &&
      longitude !== null &&
      originalGpsKey.length > 0 &&
      currentFormKey === originalGpsKey
    ) {
      return { lat: latitude, lng: longitude };
    }

    const queries = [
      `${street.trim()}, ${city.trim()}, ${state.trim()}, ${zipCode.trim()}, India`,
      `${city.trim()}, ${state.trim()}, ${zipCode.trim()}, India`,
      `${city.trim()}, ${state.trim()}, India`,
    ];

    for (const q of queries) {
      const results = await Location.geocodeAsync(q);
      if (results.length > 0) {
        return { lat: results[0].latitude, lng: results[0].longitude };
      }
    }

    throw new Error(
      "Could not pinpoint the geographic coordinates for this address. Please double-check your city, state, and zip code."
    );
  };

  const handleSaveLocation = async () => {
    if (!street.trim() || !city.trim() || !state.trim() || !zipCode.trim()) {
      setError("Please complete all address details before saving.");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      if (!baseUrl) {
        throw new Error("EXPO_PUBLIC_API_URL environment variable is missing");
      }

      const token = await SecureStore.getItemAsync("auth_token");
      if (!token) {
        throw new Error("Authentication token not found. Please log in again.");
      }

      const coords = await resolveCoordinates();

      const formattedStreet = apartment.trim()
        ? `Apt ${apartment.trim()}, ${street.trim()}`
        : street.trim();

      const payload = {
        street: formattedStreet,
        city: city.trim(),
        state: state.trim(),
        zipCode: zipCode.trim(),
        country: "India",
        label: label.charAt(0).toUpperCase() + label.slice(1),
        latitude: coords.lat,
        longitude: coords.lng,
        ...(!isEditing ? { isDefault: true } : {}),
      };

      const response = isEditing
        ? await axios.patch(
            `${baseUrl}/user/address/${params.editId}`,
            payload,
            { headers: { Authorization: `Bearer ${token}` } }
          )
        : await axios.post(`${baseUrl}/user/address`, payload, {
            headers: { Authorization: `Bearer ${token}` },
          });

      if (response.status === 200 || response.status === 201 || response.data) {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace({
            pathname: "/(customer)/addresses",
            params: params.selectable ? { selectable: params.selectable } : {},
          });
        }
      }
    } catch (err: any) {
      console.error("Add Address Submission Crash:", err);
      setError(
        err.response?.data?.message ||
          err.message ||
          "Failed to save address details"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1 }} className="flex-1 bg-bg" edges={["top"]}>
      <View className="px-6 pt-4">
        <BackButton />
      </View>

      <ScrollView
        className="px-6 pt-6"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        <Text className="text-3xl font-bold text-text">
          {isEditing ? "Edit Location" : "Save Location"}
        </Text>
        <Text className="mt-2 text-sm text-text-muted leading-6">
          {isEditing
            ? "Update your delivery address details below."
            : "Add your address details below."}
        </Text>

        {error && (
          <View className="mt-4 bg-text-muted/10 border border-text-muted/20 rounded-2xl p-4 flex-row items-center gap-3">
            <Ionicons name="alert-circle" size={20} color="#3E444E" />
            <Text className="text-text font-semibold text-sm flex-1">
              {error}
            </Text>
          </View>
        )}

        {fetchingLocation && (
          <View className="mt-4 bg-primary/10 rounded-2xl p-4 flex-row items-center gap-3">
            <ActivityIndicator size="small" color="#FF863B" />
            <Text className="text-primary font-medium text-sm">
              Fetching current location details...
            </Text>
          </View>
        )}

        <Text className="mt-8 text-lg font-semibold text-text">Address</Text>
        <FormInput
          label="Street Address"
          placeholder="Enter your street address"
          value={street}
          onChangeText={setStreet}
          editable={!submitting}
        />

        <FormInput
          label="Apartment/Suite (Optional)"
          placeholder="Apt, Suite, Floor, etc."
          value={apartment}
          onChangeText={setApartment}
          editable={!submitting}
        />

        <View className="flex-row gap-4">
          <View className="flex-1">
            <FormInput
              label="City"
              placeholder="Enter City"
              value={city}
              onChangeText={setCity}
              editable={!submitting}
            />
          </View>
          <View className="flex-1">
            <FormInput
              label="State"
              placeholder="Enter State"
              value={state}
              onChangeText={setState}
              editable={!submitting}
            />
          </View>
        </View>

        <FormInput
          label="Zip Code"
          placeholder="Enter zip code"
          value={zipCode}
          onChangeText={setZipCode}
          keyboardType="numeric"
          editable={!submitting}
        />

        <Text className="mt-8 text-lg font-semibold text-text">Label as</Text>
        <View className="flex-row items-center gap-3 mt-4 mb-4">
          {[
            { key: "home", text: "Home" },
            { key: "work", text: "Work" },
            { key: "other", text: "Other" },
          ].map((option) => (
            <TouchableOpacity
              key={option.key}
              onPress={() => setLabel(option.key)}
              disabled={submitting}
              className={`flex-1 rounded-full px-4 py-3 items-center justify-center border ${
                label === option.key
                  ? "border-primary bg-primary/10"
                  : "border-gray-200 bg-gray-50"
              }`}
            >
              <Text
                className={`text-sm font-semibold ${
                  label === option.key ? "text-primary" : "text-text"
                }`}
              >
                {option.text}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View className="mt-8 mb-4">
          {submitting ? (
            <ActivityIndicator size="large" color="#FF863B" />
          ) : (
            <PrimaryButton
              title={isEditing ? "Update location" : "Save location"}
              disabled={fetchingLocation}
              onPress={handleSaveLocation}
            />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
