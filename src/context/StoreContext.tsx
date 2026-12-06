import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiRequest,
  type CartDto,
  type ProductDto,
  type UserDto,
} from '../lib/api';

export interface ToastNotice {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface StoreContextValue {
  user: UserDto | null;
  authLoading: boolean;
  cart: CartDto;
  cartLoading: boolean;
  wishlistIds: number[];
  compareProducts: ProductDto[];
  recentlyViewed: ProductDto[];
  isCartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  isCompareOpen: boolean;
  setCompareOpen: (open: boolean) => void;
  quickViewProduct: ProductDto | null;
  setQuickViewProduct: (product: ProductDto | null) => void;
  toasts: ToastNotice[];
  notify: (message: string, type?: ToastNotice['type']) => void;
  dismissToast: (id: string) => void;
  refreshSession: () => Promise<void>;
  refreshCart: () => Promise<void>;
  refreshWishlist: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<UserDto>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
  }) => Promise<UserDto>;
  signOut: () => Promise<void>;
  addToCart: (productId: number, variantId?: string, quantity?: number) => Promise<boolean>;
  updateCartItemQty: (itemId: number, quantity: number) => Promise<void>;
  removeCartItem: (itemId: number) => Promise<void>;
  toggleWishlist: (productId: number) => Promise<void>;
  toggleCompare: (product: ProductDto) => void;
  clearCompare: () => void;
  trackRecentlyViewed: (product: ProductDto) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);
const RECENTLY_VIEWED_KEY = 'brotech_recently_viewed_v1';

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cart, setCart] = useState<CartDto>({
    cartId: null,
    items: [],
    itemCount: 0,
    subtotalInr: 0,
  });
  const [cartLoading, setCartLoading] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [compareProducts, setCompareProducts] = useState<ProductDto[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<ProductDto[]>(() => {
    try {
      const raw = localStorage.getItem(RECENTLY_VIEWED_KEY);
      return raw ? (JSON.parse(raw) as ProductDto[]) : [];
    } catch {
      return [];
    }
  });
  const [isCartOpen, setCartOpen] = useState(false);
  const [isCompareOpen, setCompareOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<ProductDto | null>(null);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, type: ToastNotice['type'] = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    [],
  );

  const refreshCart = useCallback(async () => {
    try {
      const data = await apiRequest<CartDto>('/api/cart');
      setCart(data);
    } catch {
      // Non-fatal on initial load
    }
  }, []);

  const refreshWishlist = useCallback(async () => {
    try {
      const data = await apiRequest<{ items: Array<{ productId: number }> }>('/api/wishlist');
      setWishlistIds(data.items.map((x) => x.productId));
    } catch {
      setWishlistIds([]);
    }
  }, []);

  const refreshSession = useCallback(async () => {
    setAuthLoading(true);
    try {
      const data = await apiRequest<{ user: UserDto | null }>('/api/auth/session');
      setUser(data.user);
      if (data.user) {
        await refreshWishlist();
      } else {
        setWishlistIds([]);
      }
    } catch {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, [refreshWishlist]);

  useEffect(() => {
    void refreshSession();
    void refreshCart();
  }, [refreshSession, refreshCart]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const data = await apiRequest<{ user: UserDto }>('/api/auth/signin', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setUser(data.user);
      await Promise.all([refreshCart(), refreshWishlist()]);
      notify(`Welcome back, ${data.user.name.split(' ')[0]}!`, 'success');
      return data.user;
    },
    [notify, refreshCart, refreshWishlist],
  );

  const register = useCallback(
    async (payload: { name: string; email: string; password: string; phone?: string }) => {
      const data = await apiRequest<{ user: UserDto }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setUser(data.user);
      await Promise.all([refreshCart(), refreshWishlist()]);
      notify('Account created! Welcome to BRO TECH.', 'success');
      return data.user;
    },
    [notify, refreshCart, refreshWishlist],
  );

  const signOut = useCallback(async () => {
    await apiRequest('/api/auth/signout', { method: 'POST' });
    setUser(null);
    setWishlistIds([]);
    await refreshCart();
    notify('Signed out safely.', 'info');
  }, [notify, refreshCart]);

  const addToCart = useCallback(
    async (productId: number, variantId = 'default', quantity = 1) => {
      setCartLoading(true);
      try {
        const nextCart = await apiRequest<CartDto>('/api/cart/items', {
          method: 'POST',
          body: JSON.stringify({ productId, variantId, quantity }),
        });
        setCart(nextCart);
        setCartOpen(true);
        notify('Added to your bag.', 'success');
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to add item', 'error');
        return false;
      } finally {
        setCartLoading(false);
      }
    },
    [notify],
  );

  const updateCartItemQty = useCallback(
    async (itemId: number, quantity: number) => {
      setCartLoading(true);
      try {
        const nextCart = await apiRequest<CartDto>(`/api/cart/items/${itemId}`, {
          method: 'PATCH',
          body: JSON.stringify({ quantity }),
        });
        setCart(nextCart);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to update quantity', 'error');
      } finally {
        setCartLoading(false);
      }
    },
    [notify],
  );

  const removeCartItem = useCallback(
    async (itemId: number) => {
      setCartLoading(true);
      try {
        const nextCart = await apiRequest<CartDto>(`/api/cart/items/${itemId}`, {
          method: 'DELETE',
        });
        setCart(nextCart);
        notify('Removed item from cart.', 'info');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to remove item', 'error');
      } finally {
        setCartLoading(false);
      }
    },
    [notify],
  );

  const toggleWishlist = useCallback(
    async (productId: number) => {
      if (!user) {
        notify('Please sign in to save products to your wishlist.', 'info');
        return;
      }
      try {
        const res = await apiRequest<{ wishlisted: boolean }>('/api/wishlist/toggle', {
          method: 'POST',
          body: JSON.stringify({ productId }),
        });
        setWishlistIds((prev) =>
          res.wishlisted
            ? Array.from(new Set([...prev, productId]))
            : prev.filter((id) => id !== productId),
        );
        notify(res.wishlisted ? 'Saved to wishlist.' : 'Removed from wishlist.', 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Wishlist update failed', 'error');
      }
    },
    [notify, user],
  );

  const toggleCompare = useCallback(
    (product: ProductDto) => {
      setCompareProducts((prev) => {
        const exists = prev.some((p) => p.id === product.id);
        if (exists) {
          return prev.filter((p) => p.id !== product.id);
        }
        if (prev.length >= 4) {
          notify('You can compare up to 4 products at once.', 'info');
          return prev;
        }
        notify(`${product.name.split('(')[0].trim()} added to compare.`, 'success');
        return [...prev, product];
      });
    },
    [notify],
  );

  const clearCompare = useCallback(() => setCompareProducts([]), []);

  const trackRecentlyViewed = useCallback((product: ProductDto) => {
    setRecentlyViewed((prev) => {
      const next = [product, ...prev.filter((p) => p.id !== product.id)].slice(0, 8);
      try {
        localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      return next;
    });
  }, []);

  return (
    <StoreContext.Provider
      value={{
        user,
        authLoading,
        cart,
        cartLoading,
        wishlistIds,
        compareProducts,
        recentlyViewed,
        isCartOpen,
        setCartOpen,
        isCompareOpen,
        setCompareOpen,
        quickViewProduct,
        setQuickViewProduct,
        toasts,
        notify,
        dismissToast,
        refreshSession,
        refreshCart,
        refreshWishlist,
        signIn,
        register,
        signOut,
        addToCart,
        updateCartItemQty,
        removeCartItem,
        toggleWishlist,
        toggleCompare,
        clearCompare,
        trackRecentlyViewed,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
