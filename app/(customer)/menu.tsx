import { CATEGORY_UI_CONFIG } from "@/src/constants/allCatagories";
import { ItemCategory } from "@/src/types/catagories";
import { Ionicons } from "@expo/vector-icons";
import axios from "axios";
import { Image } from "expo-image";
import * as Location from "expo-location";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import type { ComponentProps } from "react";
import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  RefreshControl,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { FlatList as GHFlatList } from "react-native-gesture-handler";
import { SafeAreaView } from "react-native-safe-area-context";
import ActiveOrderBar from "../../src/components/ActiveOrderBar";
import CategoryPill from "../../src/components/CategoryPill";
import FloatingCartBanner from "../../src/components/FloatingCartBanner";
import FoodGridCard, { GridFoodItem } from "../../src/components/FoodGridCard";
import ItemDetailModal from "../../src/components/itemDetailModel";
import RestaurantCard, {
  Restaurant,
} from "../../src/components/RestaurantCard";
import ServiceNotAvailable from "../../src/components/ServiceNotAvailable";
import { useCart } from "../../src/contexts/CartContext";
import { getLocationWithTimeout } from "../../src/utils/locationHelper";

type IonName = ComponentProps<typeof Ionicons>["name"];

interface ApiItemsResponse {
  items: GridFoodItem[];
}

interface ApiRestaurantsResponse {
  restaurants: Restaurant[];
}

interface UserAddress {
  id: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  label: string | null | undefined;
  latitude?: number | null;
  longitude?: number | null;
  isDefault: boolean;
}

const getCategoryUI = (cat: ItemCategory) => {
  const config = CATEGORY_UI_CONFIG[cat];
  return {
    id: cat,
    title: config.title,
    image: "image" in config ? config.image : undefined,
    icon: "icon" in config ? (config.icon as IonName) : undefined,
  };
};

const MENU_CATEGORIES = [
  { id: "all", title: "All", icon: "flame" as const, image: undefined },
  ...Object.values(ItemCategory)
    .filter((cat) => cat in CATEGORY_UI_CONFIG)
    .map((cat) => getCategoryUI(cat)),
];

const getTimeGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning!";
  if (hour < 17) return "Good Afternoon!";
  return "Good Evening!";
};

const baseUrl = process.env.EXPO_PUBLIC_API_URL;

interface MenuHeaderProps {
  selectedAddressLabel: string;
  onLocationPress: () => void;
  onProfilePress: () => void;
  userName: string;
  greeting: string;
  search: string;
  onSearchChange: (text: string) => void;
  isSearching: boolean;
  restaurantsCount: number;
  activeCategory: string;
  onSelectCategory: (id: string) => void;
  error: string | null;
  loading: boolean;
  items: GridFoodItem[];
  searchLoading: boolean;
  searchItems: GridFoodItem[];
  searchRestaurantsCount: number;
  cartQuantities: Record<string, number>;
  onOpenItem: (item: GridFoodItem) => void;
  onQuickAdd: (item: GridFoodItem) => void;
  onIncrease: (item: GridFoodItem) => void;
  onDecrease: (item: GridFoodItem) => void;
}

const MenuHeader = memo(function MenuHeader({
  selectedAddressLabel,
  onLocationPress,
  onProfilePress,
  userName,
  greeting,
  search,
  onSearchChange,
  isSearching,
  restaurantsCount,
  activeCategory,
  onSelectCategory,
  error,
  loading,
  items,
  searchLoading,
  searchItems,
  searchRestaurantsCount,
  cartQuantities,
  onOpenItem,
  onQuickAdd,
  onIncrease,
  onDecrease,
}: MenuHeaderProps) {
  const renderCategoryItem = useCallback(
    ({ item: category }: { item: (typeof MENU_CATEGORIES)[number] }) => (
      <CategoryPill
        title={category.title}
        imageSource={category.image}
        iconName={category.icon}
        isActive={activeCategory === category.id}
        onPress={() => onSelectCategory(category.id)}
      />
    ),
    [activeCategory, onSelectCategory]
  );

  const renderFoodCard = useCallback(
    ({ item }: { item: GridFoodItem }) => (
      <FoodGridCard
        item={item}
        className="mr-4 w-[190px]"
        onPress={onOpenItem}
        onAdd={onQuickAdd}
        cartQuantity={cartQuantities[item.id] || 0}
        onIncrease={onIncrease}
        onDecrease={onDecrease}
      />
    ),
    [cartQuantities, onOpenItem, onQuickAdd, onIncrease, onDecrease]
  );

  return (
    <View className="px-6 pt-6">
      <View className="flex-row items-center justify-between mb-6">
        <View className="flex-1 pr-4">
          <Text className="text-xs uppercase tracking-[0.3em] text-primary font-bold">
            Deliver to
          </Text>
          <TouchableOpacity
            onPress={onLocationPress}
            className="mt-3 flex-row items-center gap-2"
          >
            <Text
              className="text-base font-bold text-text"
              numberOfLines={1}
            >
              {selectedAddressLabel || "Select location"}
            </Text>
            <Ionicons name="chevron-down" size={18} color="#0D0D0D" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={onProfilePress}
          className="h-13 w-13 rounded-full overflow-hidden border border-gray-100"
        >
          <Image
            source={require("../../assets/images/user.png")}
            style={{ width: "100%", height: "100%", backgroundColor: "#E5E7EB" }}
            contentFit="cover"
          />
        </TouchableOpacity>
      </View>

      <Text className="text-3xl font-bold text-text">
        {userName ? `Hey ${userName},` : "Hey,"}
      </Text>
      <Text className="text-3xl font-bold text-text">{greeting}</Text>

      <View className="mt-6 rounded-3xl bg-white px-4 py-4 border border-gray-100 flex-row items-center gap-3">
        <Ionicons name="search" size={20} color="#D1D5DB" />
        <TextInput
          value={search}
          onChangeText={onSearchChange}
          placeholder="Search dishes or restaurants..."
          className="flex-1 text-base text-text"
          placeholderTextColor="#9CA3AF"
        />
        {isSearching && (
          <TouchableOpacity onPress={() => onSearchChange("")}>
            <Ionicons name="close-circle" size={20} color="#9CA3AF" />
          </TouchableOpacity>
        )}
      </View>

      {restaurantsCount > 0 && !isSearching && (
        <>
          <View className="mt-6" style={{ marginHorizontal: -24 }}>
            <GHFlatList
              horizontal
              data={MENU_CATEGORIES}
              keyExtractor={(c) => c.id}
              renderItem={renderCategoryItem}
              extraData={activeCategory}
              showsHorizontalScrollIndicator={false}
              nestedScrollEnabled={true}
              directionalLockEnabled={true}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingHorizontal: 24 }}
            />
          </View>

          {error && (
            <View className="bg-red-100 border border-red-300 rounded-lg p-3 mt-6 mb-2">
              <Text className="text-red-700 text-sm font-semibold">
                Error Loading Feed
              </Text>
              <Text className="text-red-600 text-xs mt-1">{error}</Text>
            </View>
          )}

          <View className="mt-8">
            <View className="flex-row items-center justify-between px-0 mb-4">
              <Text className="text-xl font-bold text-text">
                {activeCategory === "all"
                  ? "Discover Items"
                  : MENU_CATEGORIES.find((c) => c.id === activeCategory)?.title}
              </Text>
            </View>

            {loading ? (
              <ActivityIndicator
                size="small"
                color="#FF863B"
                className="py-8"
              />
            ) : items.length > 0 ? (
              <View style={{ marginHorizontal: -24 }}>
                <GHFlatList
                  horizontal
                  data={items}
                  keyExtractor={(item) => item.id}
                  renderItem={renderFoodCard}
                  extraData={cartQuantities}
                  showsHorizontalScrollIndicator={false}
                  nestedScrollEnabled={true}
                  directionalLockEnabled={true}
                  keyboardShouldPersistTaps="handled"
                  initialNumToRender={5}
                  maxToRenderPerBatch={5}
                  windowSize={3}
                  contentContainerStyle={{ paddingHorizontal: 24 }}
                />
              </View>
            ) : (
              <View className="py-8">
                <Text className="text-gray-400 font-semibold">
                  {activeCategory === "all"
                    ? "No food options available to explore."
                    : "No kitchen items prepared for this category today."}
                </Text>
              </View>
            )}
          </View>

          <View className="mt-8 mb-4">
            <Text className="text-xl font-bold text-text">
              Open Restaurants
            </Text>
          </View>
        </>
      )}

      {isSearching && (
        <View className="mt-6">
          {searchLoading ? (
            <ActivityIndicator size="small" color="#FF863B" className="py-4" />
          ) : (
            <>
              {searchItems.length > 0 && (
                <View className="mb-6">
                  <Text className="text-xl font-bold text-text mb-3">
                    Dishes ({searchItems.length})
                  </Text>
                  <View style={{ marginHorizontal: -24 }}>
                    <GHFlatList
                      horizontal
                      data={searchItems}
                      keyExtractor={(item) => item.id}
                      renderItem={renderFoodCard}
                      extraData={cartQuantities}
                      showsHorizontalScrollIndicator={false}
                      nestedScrollEnabled={true}
                      directionalLockEnabled={true}
                      keyboardShouldPersistTaps="handled"
                      initialNumToRender={5}
                      contentContainerStyle={{ paddingHorizontal: 24 }}
                    />
                  </View>
                </View>
              )}
              <Text className="text-xl font-bold text-text mb-4">
                Restaurants ({searchRestaurantsCount})
              </Text>
            </>
          )}
        </View>
      )}
    </View>
  );
});

export default function MenuScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ selectedAddressLabel?: string }>();

  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [selectedItem, setSelectedItem] = useState<GridFoodItem | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const [items, setItems] = useState<GridFoodItem[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [searchRestaurants, setSearchRestaurants] = useState<Restaurant[]>([]);
  const [searchItems, setSearchItems] = useState<GridFoodItem[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);

  const [loading, setLoading] = useState(false);
  const [restaurantLoading, setRestaurantLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedAddressLabel, setSelectedAddressLabel] =
    useState<string>("Loading...");
  const [addressLoading, setAddressLoading] = useState(true);
  const [currentCity, setCurrentCity] = useState<string>("");
  const [activeLat, setActiveLat] = useState<number | null>(null);
  const [activeLng, setActiveLng] = useState<number | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [userName, setUserName] = useState<string>("");

  const [guestCityModalVisible, setGuestCityModalVisible] = useState(false);
  const [guestCityInput, setGuestCityInput] = useState("");

  const currentCityRef = useRef(currentCity);
  currentCityRef.current = currentCity;
  const selectedAddressLabelRef = useRef(selectedAddressLabel);
  selectedAddressLabelRef.current = selectedAddressLabel;

  const loadActiveLocation = useCallback(async () => {
    try {
      if (selectedAddressLabelRef.current === "Loading...") {
        setAddressLoading(true);
      }

      const token = await SecureStore.getItemAsync("auth_token");
      if (!token || !baseUrl) {
        setIsLoggedIn(false);
        setUserName("");
        if (currentCityRef.current) return;

        try {
          const { status } =
            await Location.requestForegroundPermissionsAsync();
          if (status === "granted") {
            const pos = await getLocationWithTimeout(3500);
            if (pos) {
              setActiveLat(pos.coords.latitude);
              setActiveLng(pos.coords.longitude);
              const places = await Location.reverseGeocodeAsync({
                latitude: pos.coords.latitude,
                longitude: pos.coords.longitude,
              });
              const guestCity =
                places[0]?.city ||
                places[0]?.subregion ||
                places[0]?.district ||
                "";
              if (guestCity) {
                setSelectedAddressLabel(guestCity);
                setCurrentCity(guestCity);
                return;
              }
            }
          }
        } catch {
          // Ignore GPS failure in guest mode
        }
        setSelectedAddressLabel("Select location");
        setCurrentCity("");
        setActiveLat(null);
        setActiveLng(null);
        setRestaurants([]);
        return;
      }

      setIsLoggedIn(true);
      const [addrRes, meRes] = await Promise.all([
        axios.get<UserAddress>(`${baseUrl}/user/addresses/default`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        axios
          .get<{ name?: string | null }>(`${baseUrl}/user/me`, {
            headers: { Authorization: `Bearer ${token}` },
          })
          .catch(() => null),
      ]);

      if (meRes?.data?.name) {
        setUserName(meRes.data.name.split(" ")[0]);
      }

      const activeAddress = addrRes.data;
      if (activeAddress && activeAddress.id) {
        setSelectedAddressLabel(
          activeAddress.label || `${activeAddress.street}, ${activeAddress.city}`
        );
        setCurrentCity(activeAddress.city);
        if (activeAddress.latitude != null && activeAddress.longitude != null) {
          setActiveLat(activeAddress.latitude);
          setActiveLng(activeAddress.longitude);
        } else {
          setActiveLat(null);
          setActiveLng(null);
        }
      } else {
        setSelectedAddressLabel("Select location");
        setCurrentCity("");
        setActiveLat(null);
        setActiveLng(null);
        setRestaurants([]);
      }
    } catch (err: any) {
      console.error("Failed to fetch default address:", err);
      if (err?.response?.status === 401) {
        await SecureStore.deleteItemAsync("auth_token");
        setIsLoggedIn(false);
        setUserName("");
      }
      setSelectedAddressLabel("Select location");
      setCurrentCity("");
      setActiveLat(null);
      setActiveLng(null);
      setRestaurants([]);
    } finally {
      setAddressLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadActiveLocation();
    }, [loadActiveLocation])
  );

  useEffect(() => {
    if (params.selectedAddressLabel) {
      setSelectedAddressLabel(params.selectedAddressLabel);
    }
  }, [params.selectedAddressLabel]);

  useEffect(() => {
    const fetchItems = async () => {
      if (!baseUrl || !currentCity) {
        setItems([]);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const response = await axios.get<ApiItemsResponse>(
          `${baseUrl}/customer/item`,
          {
            params: {
              city: currentCity,
              category:
                activeCategory === "all"
                  ? undefined
                  : activeCategory.toUpperCase(),
            },
          }
        );

        if (response.data?.items) {
          setItems(response.data.items);
        } else {
          throw new Error("Invalid API response format");
        }
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Failed to fetch items";
        console.error("Connection failed:", errorMessage);
        setError(errorMessage);
        setItems([]);
      } finally {
        setLoading(false);
      }
    };

    fetchItems();
  }, [activeCategory, currentCity]);

  const fetchRestaurants = useCallback(async () => {
    if (!baseUrl || !currentCity) {
      setRestaurants([]);
      return;
    }

    setRestaurantLoading(true);
    try {
      const response = await axios.get<ApiRestaurantsResponse>(
        `${baseUrl}/customer/restaurants`,
        {
          params: {
            city: currentCity,
            ...(activeLat != null && activeLng != null
              ? { lat: activeLat, lng: activeLng }
              : {}),
          },
        }
      );
      if (response.data?.restaurants) {
        setRestaurants(response.data.restaurants);
      }
    } catch (err) {
      console.error("Failed fetching live restaurant entries:", err);
      setRestaurants([]);
    } finally {
      setRestaurantLoading(false);
    }
  }, [currentCity, activeLat, activeLng]);

  useEffect(() => {
    fetchRestaurants();
  }, [fetchRestaurants]);

  const isSearching = search.trim().length > 0;
  useEffect(() => {
    const query = search.trim();
    if (!query || !baseUrl || !currentCity) {
      setSearchRestaurants([]);
      setSearchItems([]);
      return;
    }

    let cancelled = false;
    setSearchLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await axios.get<{
          success: boolean;
          data: { restaurants: Restaurant[]; items: GridFoodItem[] };
        }>(`${baseUrl}/customer/search`, {
          params: { q: query, city: currentCity },
        });
        if (!cancelled && res.data?.data) {
          setSearchRestaurants(res.data.data.restaurants || []);
          setSearchItems(res.data.data.items || []);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Search error:", err);
          setSearchRestaurants([]);
          setSearchItems([]);
        }
      } finally {
        if (!cancelled) setSearchLoading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, currentCity]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadActiveLocation(), fetchRestaurants()]);
    setRefreshing(false);
  }, [loadActiveLocation, fetchRestaurants]);

  const { cartItems, addToCart, updateQuantity, removeFromCart } = useCart();

  const cartQuantities = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of cartItems) {
      map[item.id] = item.quantity;
    }
    return map;
  }, [cartItems]);

  const handleIncrease = useCallback(
    (item: GridFoodItem) => {
      const currentQty = cartQuantities[item.id] || 0;
      updateQuantity(item.id, currentQty + 1);
    },
    [cartQuantities, updateQuantity]
  );

  const handleDecrease = useCallback(
    (item: GridFoodItem) => {
      const currentQty = cartQuantities[item.id] || 0;
      if (currentQty <= 1) {
        removeFromCart(item.id);
      } else {
        updateQuantity(item.id, currentQty - 1);
      }
    },
    [cartQuantities, removeFromCart, updateQuantity]
  );

  const restaurantsRef = useRef(restaurants);
  restaurantsRef.current = restaurants;

  const getRestaurantName = useCallback(
    (restId: string, fallbackName?: string) => {
      const found = restaurantsRef.current.find((r) => r.id === restId);
      return found ? found.name : fallbackName || "this kitchen";
    },
    []
  );

  const quickAdd = useCallback(
    (item: GridFoodItem) => {
      addToCart({
        id: item.id,
        name: item.name,
        price: item.price,
        quantity: 1,
        imageUrl: item.imageUrl,
        isVeg: item.isVeg ?? true,
        restaurantId: item.restaurantId,
        restaurantName: getRestaurantName(
          item.restaurantId,
          item.restaurantName
        ),
      });
    },
    [addToCart, getRestaurantName]
  );

  const handleOpenItem = useCallback((item: GridFoodItem) => {
    setSelectedItem(item);
    setModalVisible(true);
  }, []);

  const handleAddToCart = useCallback(
    (item: GridFoodItem, qty: number, instructions: string) => {
      addToCart({
        id: item.id,
        name: item.name,
        price: item.price,
        quantity: qty,
        imageUrl: item.imageUrl,
        isVeg: item.isVeg ?? true,
        restaurantId: item.restaurantId,
        restaurantName: getRestaurantName(
          item.restaurantId,
          item.restaurantName
        ),
        instructions,
      });
      setModalVisible(false);
    },
    [addToCart, getRestaurantName]
  );

  const handleLocationPress = useCallback(() => {
    if (isLoggedIn) {
      router.push({
        pathname: "/(customer)/addresses",
        params: { selectable: "true" },
      });
    } else {
      setGuestCityInput(currentCityRef.current);
      setGuestCityModalVisible(true);
    }
  }, [isLoggedIn, router]);

  const handleProfilePress = useCallback(() => {
    router.push("/(customer)/profile");
  }, [router]);

  const handleApplyGuestCity = () => {
    const trimmed = guestCityInput.trim();
    if (!trimmed) return;
    setCurrentCity(trimmed);
    setSelectedAddressLabel(trimmed);
    setActiveLat(null);
    setActiveLng(null);
    setGuestCityModalVisible(false);
  };

  const handleRestaurantPress = useCallback(
    (item: Restaurant) => {
      router.push({
        pathname: "/(customer)/restaurant/[id]",
        params: {
          id: item.id,
          name: item.name,
          imageUrl: item.imageUrl,
          rating: item.rating.toString(),
          eta: item.eta,
          description: item.description ?? "",
          ...(item.distanceKm != null
            ? { distanceKm: String(item.distanceKm) }
            : {}),
        },
      });
    },
    [router]
  );

  const renderRestaurantItem = useCallback(
    ({ item }: { item: Restaurant }) => (
      <View className="px-6">
        <RestaurantCard restaurant={item} onPress={handleRestaurantPress} />
      </View>
    ),
    [handleRestaurantPress]
  );

  const greeting = useMemo(() => getTimeGreeting(), []);

  const headerComponent = useMemo(
    () => (
      <MenuHeader
        selectedAddressLabel={selectedAddressLabel}
        onLocationPress={handleLocationPress}
        onProfilePress={handleProfilePress}
        userName={userName}
        greeting={greeting}
        search={search}
        onSearchChange={setSearch}
        isSearching={isSearching}
        restaurantsCount={restaurants.length}
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
        error={error}
        loading={loading}
        items={items}
        searchLoading={searchLoading}
        searchItems={searchItems}
        searchRestaurantsCount={searchRestaurants.length}
        cartQuantities={cartQuantities}
        onOpenItem={handleOpenItem}
        onQuickAdd={quickAdd}
        onIncrease={handleIncrease}
        onDecrease={handleDecrease}
      />
    ),
    [
      selectedAddressLabel,
      handleLocationPress,
      handleProfilePress,
      userName,
      greeting,
      search,
      isSearching,
      restaurants.length,
      activeCategory,
      error,
      loading,
      items,
      searchLoading,
      searchItems,
      searchRestaurants.length,
      cartQuantities,
      handleOpenItem,
      quickAdd,
      handleIncrease,
      handleDecrease,
    ]
  );

  const displayedRestaurants = isSearching ? searchRestaurants : restaurants;

  return (
    <SafeAreaView style={{ flex: 1 }} className="flex-1 bg-bg">
      {(addressLoading || (restaurantLoading && restaurants.length === 0)) &&
      !refreshing ? (
        <View style={{ flex: 1 }} className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#FF863B" />
        </View>
      ) : (
        <FlatList
          key="restaurants-list"
          data={displayedRestaurants}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={["#FF863B"]}
            />
          }
          ListHeaderComponent={headerComponent}
          renderItem={renderRestaurantItem}
          initialNumToRender={5}
          maxToRenderPerBatch={5}
          windowSize={5}
          removeClippedSubviews={true}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            isSearching ? (
              searchLoading || searchItems.length > 0 ? null : (
                <View className="py-12 flex items-center justify-center">
                  <Text className="text-gray-400 font-semibold text-base">
                    No matching dishes or restaurants found.
                  </Text>
                </View>
              )
            ) : (
              <ServiceNotAvailable
                currentCity={currentCity}
                isLoggedIn={isLoggedIn}
                onGuestPickCity={() => {
                  setGuestCityInput(currentCity);
                  setGuestCityModalVisible(true);
                }}
              />
            )
          }
          contentContainerStyle={{
            paddingBottom: cartItems.length > 0 ? 180 : 120,
          }}
          showsVerticalScrollIndicator={false}
        />
      )}

      <ItemDetailModal
        visible={modalVisible}
        item={selectedItem}
        onClose={() => setModalVisible(false)}
        onAddToCart={handleAddToCart}
      />

      <Modal
        visible={guestCityModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setGuestCityModalVisible(false)}
      >
        <View className="flex-1 justify-center items-center bg-black/50 px-6">
          <View className="w-full bg-white rounded-3xl p-6 shadow-xl">
            <Text className="text-xl font-bold text-text mb-2">
              Choose Your City
            </Text>
            <Text className="text-sm text-text-muted mb-4">
              Enter your city to browse restaurants without logging in.
            </Text>
            <TextInput
              value={guestCityInput}
              onChangeText={setGuestCityInput}
              placeholder="e.g. Guwahati, Mumbai, Jorhat"
              className="bg-gray-50 border border-gray-200 rounded-2xl p-4 text-base text-text mb-4"
            />
            <View className="flex-row gap-3">
              <TouchableOpacity
                onPress={() => setGuestCityModalVisible(false)}
                className="flex-1 bg-gray-100 py-3.5 rounded-2xl items-center"
              >
                <Text className="font-bold text-text-muted">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleApplyGuestCity}
                className="flex-1 bg-primary py-3.5 rounded-2xl items-center"
              >
                <Text className="font-bold text-white">Apply</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <FloatingCartBanner />
      <ActiveOrderBar bottomOffset={cartItems.length > 0 ? 104 : 24} />
    </SafeAreaView>
  );
}
