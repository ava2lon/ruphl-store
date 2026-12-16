"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
type CartItem = { productId: string; slug: string; name: string; image: string; variantId: string; variantLabel: string; colorName?: string; price: number; qty: number; stock: number };
type Ctx = {
  user: any; cart: CartItem[]; cartCount: number; subtotal: number; wishlist: string[]; cartOpen: boolean;
  setCartOpen: (b: boolean) => void; refresh: () => Promise<void>; addToBag: (productId: string, variantId?: string, qty?: number, openDrawer?: boolean) => Promise<boolean>;
  updateQty: (productId: string, variantId: string, qty: number) => Promise<void>; removeItem: (productId: string, variantId: string) => Promise<void>;
  toggleWish: (id: string) => Promise<void>; toast: string; showToast: (m: string) => void; logout: () => Promise<void>;
};
const C = createContext<Ctx | null>(null);
export const useStore = () => { const v = useContext(C); if (!v) throw new Error("store context missing"); return v; };
export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any>(null); const [cart, setCart] = useState<CartItem[]>([]); const [subtotal, setSubtotal] = useState(0);
  const [cartOpen, setCartOpen] = useState(false); const [toast, setToast] = useState(""); const timer = useRef<any>(null);
  const [guestWish, setGuestWish] = useState<string[]>([]); const syncedFor = useRef("");
  const showToast = useCallback((m: string) => { setToast(m); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(""), 2600); }, []);
  const refresh = useCallback(async () => {
    try {
      const [me, ct] = await Promise.all([fetch("/api/auth/me"), fetch("/api/cart")]);
      const mej = await me.json().catch(() => ({})); setUser(mej.user || null);
      const ctj = await ct.json().catch(() => ({ items: [] })); setCart(ctj.items || []); setSubtotal(ctj.subtotal || 0);
    } catch {}
  }, []);
  useEffect(() => { (async () => { try { setGuestWish(JSON.parse(localStorage.getItem("ruphl_guest_wishlist") || "[]")); } catch {} })(); }, []);
  useEffect(() => {
    if (!user?.id || syncedFor.current === user.id) return;
    syncedFor.current = user.id;
    let guest: string[] = []; try { guest = JSON.parse(localStorage.getItem("ruphl_guest_wishlist") || "[]"); } catch {}
    if (guest.length) {
      fetch("/api/wishlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ syncProductIds: guest }) })
        .then(r => r.json()).then(j => { if (j.wishlist) setUser((u: any) => u ? { ...u, wishlist: j.wishlist } : u); localStorage.removeItem("ruphl_guest_wishlist"); setGuestWish([]); }).catch(() => { syncedFor.current = ""; });
    }
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [me, ct] = await Promise.all([fetch("/api/auth/me"), fetch("/api/cart")]);
        const mej = await me.json().catch(() => ({})); if (live) setUser(mej.user || null);
        const ctj = await ct.json().catch(() => ({ items: [] })); if (live) { setCart(ctj.items || []); setSubtotal(ctj.subtotal || 0); }
      } catch {}
    })();
    return () => { live = false; };
  }, []);
  const addToBag = useCallback(async (productId: string, variantId?: string, qty = 1, openDrawer = true) => {
    const r = await fetch("/api/cart", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId, variantId, qty }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { showToast(j.error || "Could not add to bag"); return false; }
    setCart(j.items || []); setSubtotal(j.subtotal || 0); showToast("Added to your bag"); if (openDrawer) setCartOpen(true);
    fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "add_to_cart", productId }) }).catch(() => {});
    return true;
  }, [showToast]);
  const updateQty = useCallback(async (productId: string, variantId: string, qty: number) => {
    const r = await fetch("/api/cart", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId, variantId, qty }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) { showToast(j.error || "Could not update bag"); refresh(); return; }
    setCart(j.items || []); setSubtotal(j.subtotal || 0);
  }, [showToast, refresh]);
  const removeItem = useCallback(async (productId: string, variantId: string) => {
    const r = await fetch("/api/cart", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId, variantId }) });
    const j = await r.json().catch(() => ({})); setCart(j.items || []); setSubtotal(j.subtotal || 0); showToast("Removed from bag");
  }, [showToast]);
  const toggleWish = useCallback(async (id: string) => {
    if (!user) {
      setGuestWish(prev => { const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]; try { localStorage.setItem("ruphl_guest_wishlist", JSON.stringify(next)); } catch {} return next; });
      showToast(guestWish.includes(id) ? "Removed from wishlist" : "Saved — sign in to sync across devices");
      return;
    }
    const r = await fetch("/api/wishlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId: id }) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) { showToast("Sign in to save items"); window.location.href = "/auth/login?next=" + encodeURIComponent(location.pathname); return; }
    if (!r.ok) { showToast(j.error || "Could not update wishlist"); return; }
    setUser((u: any) => u ? { ...u, wishlist: j.wishlist } : u); showToast(j.wishlist.includes(id) ? "Saved to wishlist" : "Removed from wishlist");
  }, [showToast, user, guestWish]);
  const logout = useCallback(async () => { await fetch("/api/auth/logout", { method: "POST" }); setUser(null); showToast("Signed out"); refresh(); }, [refresh, showToast]);
  const value: Ctx = { user, cart, cartCount: cart.reduce((s, i) => s + i.qty, 0), subtotal, wishlist: user?.wishlist || guestWish, cartOpen, setCartOpen, refresh, addToBag, updateQty, removeItem, toggleWish, toast, showToast, logout };
  return <C.Provider value={value}>{children}<div className={`toast ${toast ? "show" : ""}`} role="status" aria-live="polite">{toast}</div></C.Provider>;
}
