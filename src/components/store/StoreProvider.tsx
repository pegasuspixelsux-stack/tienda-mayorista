"use client";

/** Estado de la tienda: catálogo en tiempo real, sesión, carrito y pedidos. */
import { onAuthStateChanged } from "firebase/auth";
import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { createContext, use, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { SiteBranding } from "./SiteBranding";
import { seedCategories, seedProducts, seedSettings } from "@/data/catalog";
import { buildSeedOrders } from "@/data/orders";
import { setCartQuantity } from "@/lib/cart";
import {
  DEMO_KEYS, demoCategories, demoProducts, demoUserList, NO_CATEGORIES, NO_PRODUCTS,
  NO_SETTINGS, NO_STATUS, withStatus,
} from "@/lib/demo-db";
import { getFirebase, isFirebaseConfigured } from "@/lib/firebase";
import { MY_ORDERS_KEY, NO_SAVED_ORDERS, rememberOrder } from "@/lib/my-orders";
import { deliveryTotals, GUEST_ID, orderNumber } from "@/lib/order-number";
import type { OrderRequest } from "@/lib/order-request";
import { salesByProduct } from "@/lib/home";
import { calculateTierPrice, effectiveTier, quoteOrder, type CartItem } from "@/lib/pricing";
import { DEMO_SESSION_KEY, signOut } from "@/lib/session";
import { useStored } from "@/lib/storage";
import type { Category, Order, Product, StoreSettings, UserProfile } from "@/types";

interface Catalog {
  products: Product[];
  categories: Category[];
  settings: StoreSettings;
}

const EMPTY_CART: CartItem[] = [];
const NO_ORDERS: Order[] = [];
const NO_USERS: UserProfile[] = [];
const NO_FAVORITES: Record<string, string[]> = {};

// El historial de demostración no depende de la fecha para contar unidades.
const SEED_ORDERS = buildSeedOrders(0).orders;

const byName = (a: Product, b: Product) => a.name.localeCompare(b.name, "es");

function useCatalog() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const { db } = getFirebase();
    const onError = (error: Error) => {
      console.error(error);
      setFailed(true);
    };
    const stops = [
      onSnapshot(
        query(collection(db, "products"), where("active", "==", true)),
        (snap) => setProducts(snap.docs.map((d) => d.data() as Product).sort(byName)),
        onError,
      ),
      onSnapshot(
        collection(db, "categories"),
        (snap) =>
          setCategories(
            snap.docs.map((d) => d.data() as Category).sort((a, b) => a.sortOrder - b.sortOrder),
          ),
        onError,
      ),
      onSnapshot(
        doc(db, "settings", "store"),
        (snap) => setSettings(snap.exists() ? (snap.data() as StoreSettings) : seedSettings),
        onError,
      ),
    ];
    return () => stops.forEach((stop) => stop());
  }, []);

  if (!isFirebaseConfigured) return null;
  const ready = products && categories && settings;
  // Colección vacía: se muestra el catálogo de muestra, sin permitir pedidos.
  const isSample = Boolean(ready) && products!.length === 0;
  return {
    status: failed ? ("error" as const) : ready ? ("ready" as const) : ("loading" as const),
    products: isSample ? [...seedProducts].sort(byName) : (products ?? []),
    categories: isSample ? seedCategories : (categories ?? []),
    realCategories: categories ?? [],
    settings: settings ?? seedSettings,
    isSample,
  };
}

function useLiveSession() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [orders, setOrders] = useState<Order[]>(NO_ORDERS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const { auth, db } = getFirebase();
    let stops: (() => void)[] = [];
    const clear = () => stops.splice(0).forEach((stop) => stop());

    const stopAuth = onAuthStateChanged(auth, (account) => {
      clear();
      setUser(null);
      setOrders(NO_ORDERS);
      if (!account) return setReady(true);
      // Hasta leer el perfil no se sabe quién es.
      setReady(false);
      stops = [
        onSnapshot(
          doc(db, "users", account.uid),
          (snap) => {
            setUser((snap.data() as UserProfile | undefined) ?? null);
            setReady(true);
          },
          (error) => {
            console.error(error);
            setReady(true);
          },
        ),
        onSnapshot(
          query(
            collection(db, "orders"),
            where("customerId", "==", account.uid),
            orderBy("createdAt", "desc"),
          ),
          (snap) => setOrders(snap.docs.map((d) => d.data() as Order)),
          (error) => console.error(error),
        ),
      ];
    });
    return () => {
      stopAuth();
      clear();
    };
  }, []);

  return { user, orders, ready };
}

/** Sesión, pedidos y stock del modo demostración (solo este navegador). */
function useDemoStore() {
  const [userId] = useStored<string | null>(DEMO_SESSION_KEY, null);
  const [userChanges] = useStored(DEMO_KEYS.users, NO_USERS);
  const [placed, setPlaced] = useStored(DEMO_KEYS.orders, NO_ORDERS);
  const [statuses] = useStored(DEMO_KEYS.orderStatus, NO_STATUS);
  const [storedProducts, setStoredProducts] = useStored(DEMO_KEYS.products, NO_PRODUCTS);
  const [addedCategories] = useStored(DEMO_KEYS.categories, NO_CATEGORIES);
  const [favorites, setFavorites] = useStored("demo-favorites", NO_FAVORITES);
  const [storedSettings] = useStored(DEMO_KEYS.settings, NO_SETTINGS);
  const [history, setHistory] = useState<Order[]>(NO_ORDERS);

  // El historial depende de la fecha actual: se genera ya en el navegador.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setHistory(buildSeedOrders(Date.now()).orders));
    return () => cancelAnimationFrame(frame);
  }, []);

  const account = demoUserList(userChanges).find((u) => u.id === userId);
  const user = account
    ? { ...account, favoriteProductIds: favorites[account.id] ?? account.favoriteProductIds }
    : null;

  const products = useMemo(() => {
    const sold = salesByProduct(withStatus([...placed, ...SEED_ORDERS], statuses));
    return demoProducts(storedProducts)
      .filter((p) => p.active)
      .map((p) => ({ ...p, salesCount: sold.get(p.id) ?? 0 }))
      .sort(byName);
  }, [storedProducts, placed, statuses]);
  const categories = useMemo(
    () => demoCategories(addedCategories).sort((a, b) => a.sortOrder - b.sortOrder),
    [addedCategories],
  );

  return {
    user,
    orders: withStatus([...placed, ...history], statuses)
      .filter((o) => o.customerId === userId)
      .sort((a, b) => b.createdAt - a.createdAt),
    catalog: {
      status: "ready" as const,
      products,
      categories,
      realCategories: categories,
      settings: storedSettings ?? seedSettings,
      isSample: false,
    },
    addOrder(order: Order) {
      setPlaced([order, ...placed]);
      // El pedido descuenta stock, igual que el backend real.
      setStoredProducts(
        demoProducts(storedProducts).map((p) => {
          const line = order.lines.find((l) => l.productId === p.id);
          return line ? { ...p, stock: Math.max(0, p.stock - line.quantity) } : p;
        }),
      );
    },
    nextSequence: placed.length + 1,
    setFavorites: (id: string, ids: string[]) => setFavorites({ ...favorites, [id]: ids }),
  };
}

export type CheckoutInput = Pick<
  OrderRequest,
  "requestId" | "paymentMethod" | "deliveryAddress" | "notes" | "customerName" | "customerPhone"
>;

function useStoreValue() {
  const demo = useDemoStore();
  const liveCatalog = useCatalog();
  const session = useLiveSession();
  const [cart, setCart] = useStored("cart", EMPTY_CART);
  const [cartOpen, setCartOpen] = useState(false);
  const [myOrders, setMyOrders] = useStored(MY_ORDERS_KEY, NO_SAVED_ORDERS);

  const catalog: Catalog & {
    status: "loading" | "ready" | "error";
    realCategories: Category[];
    isSample: boolean;
  } = liveCatalog ?? demo.catalog;
  const { categories, realCategories, settings, status, isSample } = catalog;
  // Una categoría oculta retira también sus productos de la tienda.
  const hidden = new Set(categories.filter((c) => !c.active).map((c) => c.id));
  const products = hidden.size ? catalog.products.filter((p) => !hidden.has(p.categoryId)) : catalog.products;
  const user = isFirebaseConfigured ? session.user : demo.user;
  const tier = effectiveTier(user);
  const quote = quoteOrder({ items: cart, products, categories, settings, customer: user });

  function setQuantity(productId: string, quantity: number) {
    const stock = products.find((p) => p.id === productId)?.stock ?? 0;
    setCart(setCartQuantity(cart, productId, quantity, stock));
  }

  function setQuantities(items: CartItem[]) {
    setCart(
      items.reduce(
        (next, { productId, quantity }) =>
          setCartQuantity(next, productId, quantity, products.find((p) => p.id === productId)?.stock ?? 0),
        cart,
      ),
    );
  }

  async function toggleFavorite(productId: string) {
    if (!user) return;
    const has = user.favoriteProductIds.includes(productId);
    if (isFirebaseConfigured) {
      await updateDoc(doc(getFirebase().db, "users", user.id), {
        favoriteProductIds: (has ? arrayRemove : arrayUnion)(productId),
      });
    } else {
      demo.setFavorites(
        user.id,
        has
          ? user.favoriteProductIds.filter((id) => id !== productId)
          : [...user.favoriteProductIds, productId],
      );
    }
  }

  async function placeOrder(input: CheckoutInput): Promise<Order> {
    const account = user?.role === "wholesale" ? user : null;
    if (settings.maintenance) throw new Error("La tienda está en mantenimiento.");

    if (!isFirebaseConfigured) {
      if (quote.issues.length > 0) throw new Error("Revisa el carrito antes de confirmar.");
      const now = Date.now();
      const order: Order = {
        id: input.requestId,
        number: orderNumber(new Date(now).getFullYear(), demo.nextSequence),
        customerId: account?.id ?? GUEST_ID,
        customerName: account ? account.businessName || account.displayName : input.customerName!,
        customerPhone: account?.phone ?? input.customerPhone,
        customerType: account ? "wholesale" : "guest",
        priceTier: quote.tier,
        status: "pending",
        lines: quote.lines,
        totals: deliveryTotals(quote.totals, input.deliveryAddress),
        paymentMethod: input.paymentMethod,
        deliveryAddress: input.deliveryAddress,
        notes: input.notes,
        createdAt: now,
        updatedAt: now,
      };
      demo.addOrder(order);
      setMyOrders(rememberOrder(myOrders, order));
      setCart(EMPTY_CART);
      return order;
    }

    const token = account ? await getFirebase().auth.currentUser?.getIdToken() : null;
    const response = await fetch("/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) },
      body: JSON.stringify({ ...input, items: cart, expectedTotal: deliveryTotals(quote.totals, input.deliveryAddress).total }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error ?? "No se pudo crear el pedido.");
    const order = data.order as Order;
    setMyOrders(rememberOrder(myOrders, order));
    setCart(EMPTY_CART);
    return order;
  }

  return {
    isDemo: !isFirebaseConfigured,
    status,
    products,
    categories,
    realCategories,
    isSample,
    settings,
    user,
    sessionReady: isFirebaseConfigured ? session.ready : true,
    orders: isFirebaseConfigured ? session.orders : demo.orders,
    tier,
    priceOf: (product: Product) => calculateTierPrice(product, tier, { settings, categories }),
    cart,
    cartCount: cart.reduce((sum, item) => sum + item.quantity, 0),
    quantityOf: (id: string) => cart.find((i) => i.productId === id)?.quantity ?? 0,
    setQuantity,
    setQuantities,
    quote,
    cartOpen,
    setCartOpen,
    toggleFavorite,
    placeOrder,
    async logout() {
      await signOut();
      setCart(EMPTY_CART);
    },
  };
}

const StoreContext = createContext<ReturnType<typeof useStoreValue> | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const value = useStoreValue();
  const { siteTitle, businessName, iconUrl } = value.settings;
  return (
    <StoreContext value={value}>
      <SiteBranding title={siteTitle || businessName} iconUrl={iconUrl} />
      {children}
    </StoreContext>
  );
}

type Store = ReturnType<typeof useStoreValue>;

const SEED_SALES = salesByProduct(SEED_ORDERS);
const DEMO_SERVER_PRODUCTS = seedProducts
  .map((p) => ({ ...p, salesCount: SEED_SALES.get(p.id) ?? 0 }))
  .sort(byName);
const noSubscription = () => () => {};

/** Lo que el servidor pudo renderizar: sin sesión, carrito ni ventas locales. */
function serverView(store: Store): Store {
  const { isDemo } = store;
  const context = { settings: seedSettings, categories: isDemo ? seedCategories : [] };
  return {
    ...store,
    status: isDemo ? "ready" : "loading",
    products: isDemo ? DEMO_SERVER_PRODUCTS : [],
    categories: context.categories,
    realCategories: context.categories,
    isSample: false,
    settings: seedSettings,
    user: null,
    sessionReady: isDemo,
    orders: NO_ORDERS,
    tier: 1,
    priceOf: (product: Product) => calculateTierPrice(product, 1, context),
    cart: EMPTY_CART,
    cartCount: 0,
    quantityOf: () => 0,
  };
}

export function useStore() {
  const value = use(StoreContext);
  if (!value) throw new Error("useStore requiere StoreProvider.");
  // Las zonas bajo Suspense se hidratan tarde, cuando el estado del navegador
  // ya cambió: hasta entonces deben ver lo mismo que el servidor.
  const hydrated = useSyncExternalStore(noSubscription, () => true, () => false);
  return hydrated ? value : serverView(value);
}
