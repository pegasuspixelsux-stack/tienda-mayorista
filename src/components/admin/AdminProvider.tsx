"use client";

/** Datos y acciones del panel: Firestore en vivo o modo demostración. */
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  writeBatch,
  type Query,
} from "firebase/firestore";
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from "react";
import { useWholesaleRequests } from "./useWholesaleRequests";
import { useStore } from "@/components/store/StoreProvider";
import { buildSeedOrders } from "@/data/orders";
import type { CustomerInput } from "@/lib/customer-request";
import {
  DEMO_KEYS, demoCategories, demoProducts, demoUserList, NO_CATEGORIES,
  NO_ORDERS, NO_PINS, NO_PRODUCTS, NO_SETTINGS, NO_STATUS, NO_USERS, withStatus,
} from "@/lib/demo-db";
import { slugify } from "@/lib/categories";
import { getFirebase, isFirebaseConfigured } from "@/lib/firebase";
import { staffChangeError, type StaffInput } from "@/lib/staff";
import { canMoveTo } from "@/lib/orders-admin";
import { toProduct } from "@/lib/products";
import { readStored, useStored, writeStored } from "@/lib/storage";
import type { Category, FrontOffer, Order, OrderStatus, Product, StoreSettings, UserProfile, UserRole } from "@/types";

export interface ProductSave {
  product: Omit<Product, "id" | "createdAt" | "updatedAt"> & { id?: string };
}

/** Lectura directa: varias escrituras seguidas no pueden partir del estado de React. */
const storedProducts = () => demoProducts(readStored(DEMO_KEYS.products, NO_PRODUCTS));

const byName = (a: Product, b: Product) => a.name.localeCompare(b.name, "es");
const newestFirst = (a: Order, b: Order) => b.createdAt - a.createdAt;
/** Firestore no admite undefined. */
const clean = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

export async function authFetch(url: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (isFirebaseConfigured) {
    const token = await getFirebase().auth.currentUser?.getIdToken();
    headers.set("authorization", `Bearer ${token}`);
  }
  return fetch(url, { ...init, headers });
}

async function postJson(url: string, method: string, body: unknown) {
  const response = await authFetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "No se pudo completar la operación.");
  return data;
}

/** `enabled` = el rol puede leerla; si no, no se suscribe. */
function useCollection<T>(source: () => Query, key: string, enabled = true) {
  const [items, setItems] = useState<T[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!isFirebaseConfigured || !enabled) return;
    return onSnapshot(
      source(),
      (snap) => setItems(snap.docs.map((d) => d.data() as T)),
      (error) => {
        console.error(error);
        setFailed(true);
      },
    );
    // La consulta es fija por clave.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);
  return { items: items ?? [], loading: enabled && items === null, failed };
}

function useLiveData(role: UserRole | undefined) {
  const isAdmin = role === "admin";
  const all = (name: string) => () => collection(getFirebase().db, name);
  const products = useCollection<Record<string, unknown>>(all("products"), "products");
  const users = useCollection<UserProfile>(all("users"), "users", isAdmin);
  const orders = useCollection<Order>(
    () => query(collection(getFirebase().db, "orders"), orderBy("createdAt", "desc"), limit(500)),
    "orders",
    isAdmin || role === "picker",
  );
  const sources = [products, users, orders];

  return {
    loading: sources.some((s) => s.loading),
    failed: sources.some((s) => s.failed),
    products: products.items.map(toProduct).sort(byName),
    users: users.items,
    orders: orders.items,
  };
}

function useDemoData() {
  const [storedProducts, setProducts] = useStored(DEMO_KEYS.products, NO_PRODUCTS);
  const [userChanges, setUsers] = useStored(DEMO_KEYS.users, NO_USERS);
  const [pins, setPins] = useStored(DEMO_KEYS.pins, NO_PINS);
  const [placed] = useStored(DEMO_KEYS.orders, NO_ORDERS);
  const [statuses, setStatuses] = useStored(DEMO_KEYS.orderStatus, NO_STATUS);
  // El panel solo se monta en el navegador: se puede usar la fecha actual.
  const [seed] = useState(() => buildSeedOrders(Date.now()));
  const products = useMemo(() => [...demoProducts(storedProducts)].sort(byName), [storedProducts]);

  return {
    loading: false,
    failed: false,
    products,
    users: demoUserList(userChanges, seed.users),
    orders: withStatus([...placed, ...seed.orders], statuses).sort(newestFirst),
    setProducts,
    userChanges,
    setUsers,
    pins,
    setPins,
    statuses,
    setStatuses,
  };
}

function useAdminValue() {
  const { realCategories: categories, settings, offers, isDemo, user } = useStore();
  const demo = useDemoData();
  const live = useLiveData(user?.role);
  const [storedCategories, setCategories] = useStored(DEMO_KEYS.categories, NO_CATEGORIES);
  const data = isDemo ? demo : live;
  const wholesale = useWholesaleRequests(user?.role === "admin", authFetch);
  const [, setDemoSettings] = useStored(DEMO_KEYS.settings, NO_SETTINGS);
  const allCategories = isDemo
    ? [...demoCategories(storedCategories)].sort((a, b) => a.sortOrder - b.sortOrder)
    : categories;

  async function saveProduct({ product }: ProductSave) {
    const list = isDemo ? storedProducts() : data.products;
    const now = Date.now();
    const existing = list.find((p) => p.id === product.id);
    const id =
      product.id ??
      (isDemo ? `p-${now}-${Math.random().toString(36).slice(2, 6)}` : doc(collection(getFirebase().db, "products")).id);
    const next: Product = clean({ ...product, id, createdAt: existing?.createdAt ?? now, updatedAt: now });
    if (isDemo) demo.setProducts(existing ? list.map((p) => (p.id === id ? next : p)) : [...list, next]);
    else await setDoc(doc(getFirebase().db, "products", id), next);
    return next;
  }

  async function deleteProduct(product: Product) {
    if (isDemo) demo.setProducts(storedProducts().filter((p) => p.id !== product.id));
    else await deleteDoc(doc(getFirebase().db, "products", product.id));
  }

  async function deleteCategory(category: Category) {
    if (data.products.some((p) => p.categoryId === category.id)) {
      throw new Error("Mueve sus productos a otra categoría antes de eliminarla.");
    }
    if (isDemo) setCategories(allCategories.filter((c) => c.id !== category.id));
    else await deleteDoc(doc(getFirebase().db, "categories", category.id));
  }

  async function saveStaff(input: StaffInput) {
    if (!isDemo) {
      await postJson("/api/admin/staff", "POST", input);
      return;
    }
    const problem = staffChangeError(input, demo.users, user?.id ?? "");
    if (problem) throw new Error(problem);
    const current = demo.users.find((u) => u.id === input.id);
    const profile: UserProfile = {
      priceTier: 1,
      favoriteProductIds: [],
      createdAt: Date.now(),
      ...current,
      id: input.id ?? `demo-${Date.now()}`,
      displayName: input.displayName,
      email: input.email,
      role: input.role,
      status: input.status,
    };
    demo.setUsers([...demo.userChanges.filter((u) => u.id !== profile.id), profile]);
  }

  async function addCategory(name: string): Promise<Category> {
    const slug = slugify(name);
    if (!slug) throw new Error("Escribe un nombre de categoría.");
    const existing = allCategories.find((c) => c.slug === slug);
    if (existing) return existing;
    const category: Category = {
      id: slug,
      slug,
      name: name.trim(),
      sortOrder: Math.max(0, ...allCategories.map((c) => c.sortOrder)) + 1,
      active: true,
    };
    await saveCategories([category]);
    return category;
  }

  async function setOrderStatus(order: Order, status: OrderStatus) {
    if (!isDemo) {
      await postJson(`/api/admin/orders/${order.id}`, "PATCH", { status });
      return;
    }
    if (!canMoveTo(order.status, status)) throw new Error("Primero confirma el pago.");
    demo.setStatuses({ ...demo.statuses, [order.id]: { status, updatedAt: Date.now() } });
  }

  async function saveCustomer(input: CustomerInput) {
    if (!isDemo) {
      await postJson("/api/admin/customers", "POST", input);
      return;
    }
    const { pin, id, ...fields } = input;
    const clash = demo.users.find(
      (u) =>
        u.id !== id &&
        u.phone === fields.phone,
    );
    if (clash) throw new Error(`El teléfono ya pertenece a ${clash.displayName}.`);
    const current = demo.users.find((u) => u.id === id);
    const user: UserProfile = {
      ...current,
      ...fields,
      taxId: fields.taxId,
      role: "wholesale",
      id: id ?? `demo-${Date.now()}`,
      favoriteProductIds: current?.favoriteProductIds ?? [],
      createdAt: current?.createdAt ?? Date.now(),
    };
    demo.setUsers([...demo.userChanges.filter((u) => u.id !== user.id), user]);
    if (pin) demo.setPins({ ...demo.pins, [user.id]: pin });
  }

  async function saveSettings(next: StoreSettings) {
    if (isDemo) setDemoSettings(next);
    else await setDoc(doc(getFirebase().db, "settings", "store"), clean(next));
  }

  async function saveOffers(items: FrontOffer[]) {
    if (isDemo) writeStored(DEMO_KEYS.offers, items);
    else await setDoc(doc(getFirebase().db, "settings", "offers"), clean({ items }));
  }

  async function saveCategories(changed: Category[]) {
    if (changed.length === 0) return;
    if (isDemo) {
      const ids = new Set(changed.map((c) => c.id));
      setCategories([...demoCategories(readStored(DEMO_KEYS.categories, NO_CATEGORIES)).filter((c) => !ids.has(c.id)), ...changed]);
      return;
    }
    const { db } = getFirebase();
    const batch = writeBatch(db);
    for (const category of changed) batch.set(doc(db, "categories", category.id), clean(category));
    await batch.commit();
  }

  return {
    isDemo,
    loading: data.loading,
    failed: data.failed,
    settings,
    offers,
    saveOffers,
    categories: allCategories,
    products: data.products,
    users: data.users,
    orders: data.orders,
    saveProduct,
    deleteProduct,
    addCategory,
    setOrderStatus,
    saveCustomer,
    saveSettings,
    saveCategories,
    deleteCategory,
    saveStaff,
    ...wholesale,
  };
}

const AdminContext = createContext<ReturnType<typeof useAdminValue> | null>(null);

export function AdminProvider({ children }: { children: ReactNode }) {
  return <AdminContext value={useAdminValue()}>{children}</AdminContext>;
}

export function useAdmin() {
  const value = use(AdminContext);
  if (!value) throw new Error("useAdmin requiere AdminProvider.");
  return value;
}
