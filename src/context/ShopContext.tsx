import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import {
  fetchCartApi,
  addToCartApi,
  updateCartItemQuantityApi,
  removeCartItemApi,
  clearCartApi,
  type BackendCartSummary,
  CartApiError,
} from "../services/cartApi";
import {
  fetchWishlistApi,
  addToWishlistApi,
  removeFromWishlistApi,
  type BackendWishlistItem,
  WishlistApiError,
} from "../services/wishlistApi";
import { getCustomerToken } from "../services/customerAuth";
import { resolveProductImage } from "../services/productApi";

// Programmatic client navigation helper that triggers popstate for custom router
export function navigateTo(path: string) {
  if (typeof window === "undefined") return;
  window.history.pushState({}, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo({ top: 0, behavior: "smooth" });
}

export interface SizeOption {
  id: "small" | "medium" | "large";
  title: string;
  potSize: string;
  price: string;
  priceNumeric: number;
  originalPrice: string;
  tag?: string;
}

export interface DetailedProduct {
  id: string;
  aliases: string[];
  name: string;
  subtitle: string;
  badge: string;
  badgeBg?: string;
  originalPrice: string;
  price: string;
  priceNumeric: number;
  rating: number;
  reviewCount: number;
  image: string;
  description: string;
  light: "low" | "indirect" | "bright";
  tag: string;
  sizes: SizeOption[];
}

export interface CartProductItem {
  id: string;
  variantId?: string;
  name: string;
  variant: string;
  potType: string;
  price: number;
  originalPrice?: number;
  quantity: number;
  image: string;
  isSaved?: boolean;
}

export interface SavedAddress {
  id: string;
  name: string;
  phone: string;
  addressLines: string;
  pincode: string;
  routeInfo: string;
  tag: string;
  isDefault: boolean;
}


interface ShopContextType {
  cartItems: CartProductItem[];
  isCartLoading: boolean;
  isCartMutating: boolean;
  cartError: string | null;
  reloadCart: () => Promise<void>;
  isCartAuthenticated: boolean;
  addToCart: (item: {
    id: string;
    variantId?: string;
    name: string;
    variant: string;
    potType?: string;
    price: number;
    originalPrice?: number;
    quantity: number;
    image: string;
  }) => void;
  updateQuantity: (id: string, delta: number, variantId?: string, variant?: string, potType?: string) => void;
  removeItem: (id: string, variantId?: string, variant?: string, potType?: string) => void;
  clearCart: () => void;
  subtotal: number;
  totalSavings: number;
  deliveryFee: number | null;
  totalPayable: number | null;
  totalCount: number;
  freeShippingThreshold: number;
  isFreeShipping: boolean;
  remainingForFree: number;
  shippingProgressPct: number;
  cartSummary: BackendCartSummary | null;

  // Selected Product State
  selectedProductId: string;
  setSelectedProductId: (id: string) => void;
  selectedProduct: DetailedProduct | null;
  selectProductAndNavigate: (productId: string) => void;

  // AddToBag Drawer State
  isBagOpen: boolean;
  openBag: () => void;
  closeBag: () => void;

  // Addresses
  addresses: SavedAddress[];
  selectedAddressId: string;
  setSelectedAddressId: (id: string) => void;
  selectedAddress: SavedAddress | null;

  // Navigation
  navigateTo: (path: string) => void;

  // Wishlist State & Methods
  wishlistItems: BackendWishlistItem[];
  isWishlistLoading: boolean;
  wishlistError: string | null;
  reloadWishlist: () => Promise<void>;
  isProductWishlisted: (productId: string) => boolean;
  addToWishlist: (product: {
    id: string;
    name?: string;
    price?: number;
    originalPrice?: number;
    image?: string;
    badge?: string;
    badgeVariant?: "green" | "amber" | "sage";
    description?: string;
  }) => Promise<void>;
  removeFromWishlist: (productId: string) => Promise<void>;
  toggleWishlist: (product: {
    id: string;
    name?: string;
    price?: number;
    originalPrice?: number;
    image?: string;
    badge?: string;
    badgeVariant?: "green" | "amber" | "sage";
    description?: string;
  }) => Promise<boolean>;
}

const ShopContext = createContext<ShopContextType | null>(null);

export function ShopProvider({ children }: { children: React.ReactNode }) {
  const [cartItems, setCartItems] = useState<CartProductItem[]>([]);
  const [cartSummary, setCartSummary] = useState<BackendCartSummary | null>(null);
  const [isCartLoading, setIsCartLoading] = useState<boolean>(() => !!getCustomerToken());
  const [pendingCartMutations, setPendingCartMutations] = useState<number>(0);
  const isCartMutating = pendingCartMutations > 0;
  const [cartError, setCartError] = useState<string | null>(null);
  const [isCartAuthenticated, setIsCartAuthenticated] = useState<boolean>(() => !!getCustomerToken());
  const syncSeqRef = useRef<number>(0);
  const mutationSeqRef = useRef<number>(0);

  // Wishlist state
  const [wishlistItems, setWishlistItems] = useState<BackendWishlistItem[]>([]);
  const [isWishlistLoading, setIsWishlistLoading] = useState<boolean>(() => !!getCustomerToken());
  const [wishlistError, setWishlistError] = useState<string | null>(null);
  const wishlistSyncSeqRef = useRef<number>(0);

  const syncWishlist = useCallback(async () => {
    const token = getCustomerToken();
    if (!token) {
      setWishlistItems([]);
      setIsWishlistLoading(false);
      setWishlistError(null);
      return;
    }

    const currentSeq = ++wishlistSyncSeqRef.current;
    setIsWishlistLoading(true);
    setWishlistError(null);

    try {
      const res = await fetchWishlistApi();
      if (currentSeq !== wishlistSyncSeqRef.current) return;
      setWishlistItems(res.items || []);
      setIsWishlistLoading(false);
      setWishlistError(null);
    } catch (err: unknown) {
      if (currentSeq !== wishlistSyncSeqRef.current) return;
      setIsWishlistLoading(false);
      const msg = err instanceof Error ? err.message : "Failed to load wishlist";
      setWishlistError(msg);
      if (err instanceof WishlistApiError && err.status === 401) {
        setWishlistItems([]);
      }
    }
  }, []);

  const syncCart = useCallback(async () => {
    const token = getCustomerToken();
    if (!token) {
      setIsCartAuthenticated(false);
      setCartItems([]);
      setCartSummary(null);
      setIsCartLoading(false);
      setCartError(null);
      if (typeof window !== "undefined") {
        sessionStorage.removeItem("kanchan_cart");
      }
      return;
    }

    const currentSeq = ++syncSeqRef.current;
    setIsCartAuthenticated(true);
    setIsCartLoading(true);
    setCartError(null);

    try {
      const summary = await fetchCartApi();
      if (currentSeq !== syncSeqRef.current) return;

      const mapped: CartProductItem[] = summary.items.map((item) => ({
        id: item.productId,
        variantId: item.variantId,
        name: item.name,
        variant: item.variant || "Standard",
        potType: item.potType || "Care Essential",
        price: item.price,
        originalPrice: item.originalPrice,
        quantity: item.quantity,
        image: resolveProductImage(item.image),
        isSaved: false,
      }));
      setCartSummary(summary);
      setCartItems(mapped);
      setIsCartLoading(false);
      setCartError(null);
      if (typeof window !== "undefined") {
        sessionStorage.setItem("kanchan_cart", JSON.stringify(mapped));
      }
    } catch (err: unknown) {
      if (currentSeq !== syncSeqRef.current) return;
      setIsCartLoading(false);
      const msg =
        err instanceof Error ? err.message : "Failed to load cart from server";
      setCartError(msg);
      // Only clear cart if token was explicitly invalid/expired (401).
      // Never wipe out saved cart on network errors or initial loading glitch!
      if (err instanceof CartApiError && err.status === 401) {
        setIsCartAuthenticated(false);
        setCartSummary(null);
        setCartItems([]);
      }
    }
  }, []);

  useEffect(() => {
    syncCart();
    syncWishlist();

    const handleAuthChange = () => {
      syncCart();
      syncWishlist();
    };

    window.addEventListener("kanchan:auth-change", handleAuthChange);
    window.addEventListener("storage", handleAuthChange);

    return () => {
      window.removeEventListener("kanchan:auth-change", handleAuthChange);
      window.removeEventListener("storage", handleAuthChange);
    };
  }, [syncCart, syncWishlist]);

  const [selectedProductId, setSelectedProductIdState] = useState<string>(() => {
    if (typeof window !== "undefined") {
      // Check query param e.g. /product-details?id=monstera-1
      const params = new URLSearchParams(window.location.search);
      const queryId = params.get("id");
      if (queryId) return queryId;

      // Check URL path like /product/monstera-1
      const pathParts = window.location.pathname.split("/");
      if (pathParts[1] === "product" && pathParts[2]) {
        return pathParts[2];
      }

      const saved = sessionStorage.getItem("kanchan_selected_product");
      if (saved) return saved;
    }
    return "";
  });

  const [isBagOpen, setIsBagOpen] = useState(false);
  const [addresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");


  // Sync selected product from URL changes
  useEffect(() => {
    const handleUrlSync = () => {
      const params = new URLSearchParams(window.location.search);
      const queryId = params.get("id");
      if (queryId) {
        setSelectedProductIdState(queryId);
        return;
      }
      const pathParts = window.location.pathname.split("/");
      if (pathParts[1] === "product" && pathParts[2]) {
        setSelectedProductIdState(pathParts[2]);
      }
    };

    window.addEventListener("popstate", handleUrlSync);
    return () => window.removeEventListener("popstate", handleUrlSync);
  }, []);

  const setSelectedProductId = (id: string) => {
    setSelectedProductIdState(id);
    if (typeof window !== "undefined") {
      sessionStorage.setItem("kanchan_selected_product", id);
    }
  };

  const selectProductAndNavigate = (productId: string) => {
    setSelectedProductId(productId);
    navigateTo(`/product-details?id=${productId}`);
  };

  const selectedProduct: DetailedProduct | null = null;
  const selectedAddress = addresses.find((a) => a.id === selectedAddressId) || null;

  const addToCart: ShopContextType["addToCart"] = async (newItem) => {
    const token = getCustomerToken();
    if (!token) {
      navigateTo("/login");
      return;
    }

    const currentMutationSeq = ++mutationSeqRef.current;
    setCartSummary(null);
    setPendingCartMutations((count) => count + 1);

    // Optimistic UI update
    setCartItems((prev) => {
      const existingIdx = prev.findIndex(
        (i) => i.id === newItem.id && i.variantId === newItem.variantId && i.potType === (newItem.potType || "Care Essential")
      );
      if (existingIdx > -1) {
        const copy = [...prev];
        copy[existingIdx] = {
          ...copy[existingIdx],
          quantity: copy[existingIdx].quantity + newItem.quantity,
        };
        return copy;
      }
      return [
        ...prev,
        {
          id: newItem.id,
          variantId: newItem.variantId,
          name: newItem.name,
          variant: newItem.variant,
          potType: newItem.potType || "Care Essential",
          price: newItem.price,
          originalPrice: newItem.originalPrice,
          quantity: newItem.quantity,
          image: newItem.image,
          isSaved: false,
        },
      ];
    });

    try {
      const summary = await addToCartApi({
        productId: newItem.id,
        variantId: newItem.variantId,
        quantity: newItem.quantity,
        variant: newItem.variant,
        potType: newItem.potType,
      });
      if (currentMutationSeq !== mutationSeqRef.current) return;
      const mapped = summary.items.map((item) => ({
        id: item.productId,
        variantId: item.variantId,
        name: item.name,
        variant: item.variant || "Standard",
        potType: item.potType || "Care Essential",
        price: item.price,
        originalPrice: item.originalPrice,
        quantity: item.quantity,
        image: resolveProductImage(item.image),
        isSaved: false,
      }));
      setCartSummary(summary);
      setCartItems(mapped);
    } catch (err: unknown) {
      console.error("Failed to add to database cart:", err);
      await syncCart();
    } finally {
      setPendingCartMutations((count) => Math.max(0, count - 1));
    }
  };

  const updateQuantity = async (id: string, delta: number, variantId?: string, variant?: string, potType?: string) => {
    const token = getCustomerToken();
    const targetItem = cartItems.find((i) =>
      i.id === id && i.variantId === variantId && i.potType === (potType || i.potType) && (variantId || i.variant === variant)
    );
    if (!targetItem) return;

    const nextQty = targetItem.quantity + delta;

    // Optimistic UI update
    setCartItems((prev) =>
      prev
        .map((item) => {
          const isMatch = item.id === id && item.variantId === variantId && item.potType === (potType || item.potType) && (variantId || item.variant === variant);
          if (isMatch) {
            return nextQty > 0 ? { ...item, quantity: nextQty } : null;
          }
          return item;
        })
        .filter(Boolean) as CartProductItem[]
    );

    if (!token) return;

    const currentMutationSeq = ++mutationSeqRef.current;
    setCartSummary(null);
    setPendingCartMutations((count) => count + 1);

    try {
      const summary = await updateCartItemQuantityApi({
        productId: id,
        quantity: nextQty,
        variant,
          variantId,
        potType: targetItem.potType,
      });
      if (currentMutationSeq !== mutationSeqRef.current) return;
      const mapped = summary.items.map((item) => ({
        id: item.productId,
        variantId: item.variantId,
        name: item.name,
        variant: item.variant || "Standard",
        potType: item.potType || "Care Essential",
        price: item.price,
        originalPrice: item.originalPrice,
        quantity: item.quantity,
        image: resolveProductImage(item.image),
        isSaved: false,
      }));
      setCartSummary(summary);
      setCartItems(mapped);
    } catch (err: unknown) {
      console.error("Failed to update cart quantity in database:", err);
      await syncCart();
    } finally {
      setPendingCartMutations((count) => Math.max(0, count - 1));
    }
  };

  const removeItem = async (id: string, variantId?: string, variant?: string, potType?: string) => {
    const token = getCustomerToken();
    const targetItem = cartItems.find((i) =>
      i.id === id && i.variantId === variantId && i.potType === (potType || i.potType) && (variantId || i.variant === variant)
    );

    // Optimistic UI update
    setCartItems((prev) =>
      prev.filter((item) => {
        const isMatch = item.id === id && item.variantId === variantId && item.potType === (potType || item.potType) && (variantId || item.variant === variant);
        return !isMatch;
      })
    );

    if (!token) return;

    const currentMutationSeq = ++mutationSeqRef.current;
    setCartSummary(null);
    setPendingCartMutations((count) => count + 1);

    try {
      const summary = await removeCartItemApi({
          variantId,
        productId: id,
        variant,
        potType: targetItem?.potType,
      });
      if (currentMutationSeq !== mutationSeqRef.current) return;
      const mapped = summary.items.map((item) => ({
        id: item.productId,
        variantId: item.variantId,
        name: item.name,
        variant: item.variant || "Standard",
        potType: item.potType || "Care Essential",
        price: item.price,
        originalPrice: item.originalPrice,
        quantity: item.quantity,
        image: resolveProductImage(item.image),
        isSaved: false,
      }));
      setCartSummary(summary);
      setCartItems(mapped);
    } catch (err: unknown) {
      console.error("Failed to remove item from database cart:", err);
      await syncCart();
    } finally {
      setPendingCartMutations((count) => Math.max(0, count - 1));
    }
  };

  const clearCart = async () => {
    const token = getCustomerToken();
    setCartItems([]);
    setCartSummary(null);

    if (!token) return;

    const currentMutationSeq = ++mutationSeqRef.current;
    setPendingCartMutations((count) => count + 1);

    try {
      const summary = await clearCartApi();
      if (currentMutationSeq !== mutationSeqRef.current) return;
      setCartSummary(summary);
    } catch (err: unknown) {
      console.error("Failed to clear cart in database:", err);
      await syncCart();
    } finally {
      setPendingCartMutations((count) => Math.max(0, count - 1));
    }
  };

  const isProductWishlisted = useCallback(
    (productId: string): boolean => {
      const exactId = (productId || "").trim();
      if (!exactId) return false;
      return wishlistItems.some((item) => item.productId === exactId);
    },
    [wishlistItems]
  );

  const addToWishlist = useCallback(
    async (product: {
      id: string;
      name?: string;
      price?: number;
      originalPrice?: number;
      image?: string;
      badge?: string;
      badgeVariant?: "green" | "amber" | "sage";
      description?: string;
    }) => {
      const token = getCustomerToken();
      if (!token) {
        navigateTo("/login");
        return;
      }

      const exactId = (product.id || "").trim();
      if (!exactId) return;
      if (wishlistItems.some((i) => i.productId === exactId)) {
        return;
      }

      // Optimistic update
      const optimisticItem: BackendWishlistItem = {
        productId: exactId,
        name: product.name || "Plant",
        price: typeof product.price === "number" ? product.price : Number(String(product.price || "").replace(/[^\d.]/g, "")) || 0,
        ...(typeof product.originalPrice === "number" ? { originalPrice: product.originalPrice } : {}),
        image: product.image || "",
        badge: product.badge || "",
        badgeVariant: product.badgeVariant || "green",
        description: product.description || "",
        isFavorite: true,
        addedAt: new Date().toISOString(),
      };
      setWishlistItems((prev) => [optimisticItem, ...prev]);

      try {
        const res = await addToWishlistApi(exactId);
        setWishlistItems(res.items || []);
      } catch (err) {
        console.error("Failed to add to wishlist in database:", err);
        syncWishlist();
      }
    },
    [wishlistItems, syncWishlist]
  );

  const removeFromWishlist = useCallback(
    async (productId: string) => {
      const token = getCustomerToken();
      const exactId = (productId || "").trim();
      if (!exactId) return;

      // Optimistic update
      setWishlistItems((prev) => prev.filter((i) => i.productId !== exactId));

      if (!token) return;

      try {
        const res = await removeFromWishlistApi(exactId);
        setWishlistItems(res.items || []);
      } catch (err) {
        console.error("Failed to remove from wishlist in database:", err);
        syncWishlist();
      }
    },
    [syncWishlist]
  );

  const toggleWishlist = useCallback(
    async (product: {
      id: string;
      name?: string;
      price?: number;
      originalPrice?: number;
      image?: string;
      badge?: string;
      badgeVariant?: "green" | "amber" | "sage";
      description?: string;
    }): Promise<boolean> => {
      const token = getCustomerToken();
      if (!token) {
        navigateTo("/login");
        return false;
      }

      const alreadyWishlisted = isProductWishlisted(product.id);
      if (alreadyWishlisted) {
        await removeFromWishlist(product.id);
        return false;
      } else {
        await addToWishlist(product);
        return true;
      }
    },
    [isProductWishlisted, addToWishlist, removeFromWishlist]
  );

  const subtotal =
    cartSummary !== null
      ? cartSummary.subtotal
      : cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const totalSavings =
    cartSummary !== null
      ? cartSummary.totalSavings
      : cartItems.reduce((sum, item) => {
          if (item.originalPrice && item.originalPrice > item.price) {
            return sum + (item.originalPrice - item.price) * item.quantity;
          }
          return sum;
        }, 0);

  const totalCount =
    cartSummary !== null
      ? cartSummary.itemCount
      : cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const freeShippingThreshold = cartSummary?.freeShippingThreshold ?? 0;
  const deliveryFee =
    cartSummary !== null
      ? cartSummary.deliveryFee
      : cartItems.length === 0
      ? 0
      : null;
  const totalPayable =
    cartSummary !== null
      ? cartSummary.totalPayable
      : cartItems.length === 0
      ? 0
      : null;
  const isFreeShipping = cartSummary?.isFreeShipping ?? true;
  const remainingForFree = 0;
  const shippingProgressPct = 100;

  const openBag = () => setIsBagOpen(true);
  const closeBag = () => setIsBagOpen(false);

  return (
    <ShopContext.Provider
      value={{
        cartItems,
        isCartLoading,
        isCartMutating,
        cartError,
        reloadCart: syncCart,
        isCartAuthenticated,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
        subtotal,
        totalSavings,
        deliveryFee,
        totalPayable,
        totalCount,
        freeShippingThreshold,
        isFreeShipping,
        remainingForFree,
        shippingProgressPct,
        cartSummary,
        selectedProductId,
        setSelectedProductId,
        selectedProduct,
        selectProductAndNavigate,
        isBagOpen,
        openBag,
        closeBag,
        addresses,
        selectedAddressId,
        setSelectedAddressId,
        selectedAddress,
        navigateTo,
        wishlistItems,
        isWishlistLoading,
        wishlistError,
        reloadWishlist: syncWishlist,
        isProductWishlisted,
        addToWishlist,
        removeFromWishlist,
        toggleWishlist,
      }}
    >
      {children}
    </ShopContext.Provider>
  );
}

export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) {
    throw new Error("useShop must be used within a ShopProvider");
  }
  return ctx;
}

