import { Ionicons } from "@expo/vector-icons";
import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { Modal, Text, TouchableOpacity, View } from "react-native";

export interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  imageUrl: string;
  isVeg: boolean;
  restaurantId: string;
  restaurantName: string;
  instructions?: string;
}

interface CartContextType {
  cartItems: CartItem[];
  addToCart: (item: CartItem) => void;
  removeFromCart: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
  total: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const cartItemsRef = useRef<CartItem[]>(cartItems);
  cartItemsRef.current = cartItems;

  const [conflictState, setConflictState] = useState<{
    visible: boolean;
    pendingItem: CartItem | null;
  }>({ visible: false, pendingItem: null });

  const addToCart = useCallback((newItem: CartItem) => {
    const current = cartItemsRef.current;
    if (current.length > 0 && current[0].restaurantId !== newItem.restaurantId) {
      setConflictState({ visible: true, pendingItem: newItem });
      return;
    }

    setCartItems((prev) => {
      const existing = prev.find((item) => item.id === newItem.id);
      if (existing) {
        return prev.map((item) =>
          item.id === newItem.id
            ? {
                ...item,
                quantity: item.quantity + newItem.quantity,
                instructions: newItem.instructions?.trim()
                  ? newItem.instructions.trim()
                  : item.instructions,
              }
            : item
        );
      }
      return [...prev, newItem];
    });
  }, []);

  const resolveConflict = useCallback((replaceCart: boolean) => {
    if (replaceCart) {
      setConflictState((prev) => {
        if (prev.pendingItem) {
          setCartItems([prev.pendingItem]);
        }
        return { visible: false, pendingItem: null };
      });
      return;
    }
    setConflictState({ visible: false, pendingItem: null });
  }, []);

  const removeFromCart = useCallback((id: string) => {
    setCartItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const updateQuantity = useCallback((id: string, quantity: number) => {
    if (quantity <= 0) {
      setCartItems((prev) => prev.filter((item) => item.id !== id));
    } else {
      setCartItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, quantity } : item))
      );
    }
  }, []);

  const clearCart = useCallback(() => {
    setCartItems([]);
  }, []);

  const total = useMemo(
    () =>
      cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cartItems]
  );

  const contextValue = useMemo(
    () => ({
      cartItems,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      total,
    }),
    [cartItems, addToCart, removeFromCart, updateQuantity, clearCart, total]
  );

  const currentRestaurantName =
    cartItems.length > 0 ? cartItems[0].restaurantName : "";
  const pendingRestaurantName = conflictState.pendingItem?.restaurantName || "";

  return (
    <CartContext.Provider value={contextValue}>
      {children}

      <Modal
        visible={conflictState.visible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => resolveConflict(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/60">
          <View className="w-10/12 min-h-80 rounded-4xl bg-white p-6 shadow-xl flex-col">
            <View className="flex-row items-center justify-between mb-4">
              <Text className="text-xl font-bold text-text">
                Replace cart item?
              </Text>
              <TouchableOpacity onPress={() => resolveConflict(false)}>
                <Ionicons name="close" size={24} color="#9CA3AF" />
              </TouchableOpacity>
            </View>

            <Text className="flex-1 text-base leading-6 text-text-muted mt-2">
              Your cart contains dishes from{" "}
              <Text className="font-bold text-text">
                {currentRestaurantName}
              </Text>
              . Do you want to discard the selection and add dishes from{" "}
              <Text className="font-bold text-text">
                {pendingRestaurantName}
              </Text>
              ?
            </Text>

            <View className="mt-auto flex-row gap-4 pt-4">
              <TouchableOpacity
                onPress={() => resolveConflict(false)}
                className="flex-1 items-center justify-center rounded-2xl bg-gray-100 py-4"
              >
                <Text className="text-base font-bold text-text">No</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => resolveConflict(true)}
                className="flex-1 items-center justify-center rounded-2xl bg-primary py-4"
              >
                <Text className="text-base font-bold text-white">Yes</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within CartProvider");
  }
  return context;
}
