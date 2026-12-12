"use client";

/** Datos y acciones del panel: Firestore en vivo o modo demostración. */
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  writeBatch,
  type Query,
} from "firebase/firestore";
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from "react";
import { useStore } from "@/components/store/StoreProvider";
import { buildSeedOrders } from "@/data/orders";
import type { CustomerInput } from "@/lib/customer-request";
import {
  DEMO_KEYS, demoCategories, demoCosts, demoProducts, demoUserList, NO_CATEGORIES, NO_COSTS,
  NO_ORDERS, NO_PINS, NO_PRODUCTS, NO_STATUS, NO_USERS, withStatus,
} from "@/lib/demo-db";
import { generateEAN13, INTERNAL_EAN_PREFIX } from "@/lib/ean13";
import { getFirebase, isFirebaseConfigured } from "@/lib/firebase";
import { stockEffect } from "@/lib/orders-admin";
import { readStored, useStored } from "@/lib/storage";
import type { Category, Cents, Order, OrderStatus, Product, ProductCost, UserProfile } from "@/types";

export interface ProductSave {
  product: Omit<Product, "id" | "createdAt" | "updatedAt"> & { id?: string };
  /** undefined = no cambiar el costo. */
  cost?: Cents;
  /** Stock que se mostraba al editar: si no cambió, se respeta el actual. */
  initialStock?: number;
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

/** Siguiente secuencia libre de códigos internos según los productos dados. */
function lastSequence(products: readonly Product[]) {
  return products.reduce(
    (max, p) =>
      p.ean13.startsWith(INTERNAL_EAN_PREFIX) ? Math.max(max, Number(p.ean13.slice(3, 12))) : max,
    0,
  );
}

function assertUnique(products: readonly Product[], candidate: ProductSave["product"]) {
  const others = products.filter((p) => p.id !== candidate.id);
  const ean = others.find((p) => p.ean13 === candidate.ean13);
  if (ean) throw new Error(`El EAN-13 ya lo usa ${ean.name}.`);
  const sku = others.find((p) => p.sku.toUpperCase() === candidate.sku.toUpperCase());
  if (sku) throw new Error(`El SKU ya lo usa ${sku.name}.`);
}

function useCollection<T>(source: () => Query, key: string) {
  const [items, setItems] = useState<T[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!isFirebaseConfigured) return;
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
  }, [key]);
  return { items: items ?? [], loading: items === null, failed };
}

function useLiveData() {
  const all = (name: string) => () => collection(getFirebase().db, name);
  const products = useCollection<Product>(all("products"), "products");
  const costs = useCollection<ProductCost>(all("productCosts"), "productCosts");
  const users = useCollection<UserProfile>(all("users"), "users");
  const orders = useCollection<Order>(
    () => query(collection(getFirebase().db, "orders"), orderBy("createdAt", "desc"), limit(500)),
    "orders",
  );
  const sources = [products, costs, users, orders];

  return {
    loading: sources.some((s) => s.loading),
    failed: sources.some((s) => s.failed),
    products: [...products.items].sort(byName),
    costs: Object.fromEntries(costs.items.map((c) => [c.productId, c.cost])),
    users: users.items,
    orders: orders.items,
  };
}

function useDemoData() {
  const [storedProducts, setProducts] = useStored(DEMO_KEYS.products, NO_PRODUCTS);
  const [costChanges, setCosts] = useStored(DEMO_KEYS.costs, NO_COSTS);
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
    costs: demoCosts(costChanges),
    users: demoUserList(userChanges, seed.users),
    orders: withStatus([...placed, ...seed.orders], statuses).sort(newestFirst),
    setProducts,
    costChanges,
    setCosts,
    userChanges,
    setUsers,
    pins,
    setPins,
    statuses,
    setStatuses,
  };
}

function useAdminValue() {
  const { realCategories: categories, settings, isDemo } = useStore();
  const demo = useDemoData();
  const live = useLiveData();
  const [addedCategories, setCategories] = useStored(DEMO_KEYS.categories, NO_CATEGORIES);
  const data = isDemo ? demo : live;
  const allCategories = isDemo
    ? demoCategories(addedCategories).sort((a, b) => a.sortOrder - b.sortOrder)
    : categories;

  async function saveProduct({ product, cost, initialStock }: ProductSave) {
    const list = isDemo ? storedProducts() : data.products;
    assertUnique(list, product);
    const now = Date.now();
    const existing = list.find((p) => p.id === product.id);
    const id =
      product.id ??
      (isDemo ? `p-${now}-${Math.random().toString(36).slice(2, 6)}` : doc(collection(getFirebase().db, "products")).id);
    const next: Product = clean({
      ...product,
      id,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
    const stockUntouched = initialStock !== undefined && product.stock === initialStock;

    if (isDemo) {
      if (existing && stockUntouched) next.stock = existing.stock;
      demo.setProducts(existing ? list.map((p) => (p.id === id ? next : p)) : [...list, next]);
      if (cost !== undefined) {
        demo.setCosts({ ...readStored(DEMO_KEYS.costs, NO_COSTS), [id]: cost });
      }
      return next;
    }

    const { db } = getFirebase();
    await runTransaction(db, async (tx) => {
      const ref = doc(db, "products", id);
      const current = (await tx.get(ref)).data() as Product | undefined;
      // Un pedido pudo cambiar el stock mientras se editaba.
      const stock = current && stockUntouched ? current.stock : next.stock;
      if (current && current.ean13 !== next.ean13) tx.delete(doc(db, "eanIndex", current.ean13));
      tx.set(doc(db, "eanIndex", next.ean13), { productId: id });
      // salesCount lo mantiene el backend: no se pierde al editar.
      tx.set(ref, {
        ...next,
        stock,
        ...(current?.salesCount !== undefined && { salesCount: current.salesCount }),
      });
      if (cost !== undefined) tx.set(doc(db, "productCosts", id), { productId: id, cost });
    });
    return next;
  }

  async function deleteProduct(product: Product) {
    if (isDemo) {
      demo.setProducts(storedProducts().filter((p) => p.id !== product.id));
      return;
    }
    const { db } = getFirebase();
    const batch = writeBatch(db);
    batch.delete(doc(db, "products", product.id));
    batch.delete(doc(db, "productCosts", product.id));
    batch.delete(doc(db, "eanIndex", product.ean13));
    await batch.commit();
  }

  /** `taken`: códigos ya asignados en esta sesión y aún no guardados. */
  async function nextEan(taken: readonly string[] = []) {
    const used = taken
      .filter((code) => code.startsWith(INTERNAL_EAN_PREFIX))
      .reduce(
        (max, code) => Math.max(max, Number(code.slice(3, 12))),
        lastSequence(isDemo ? storedProducts() : data.products),
      );
    if (isDemo) return generateEAN13(INTERNAL_EAN_PREFIX, used + 1);

    const { db } = getFirebase();
    const ref = doc(db, "counters", "ean13");
    const sequence = await runTransaction(db, async (tx) => {
      const last = ((await tx.get(ref)).data()?.last as number | undefined) ?? 0;
      const next = Math.max(last, used) + 1;
      tx.set(ref, { last: next });
      return next;
    });
    return generateEAN13(INTERNAL_EAN_PREFIX, sequence);
  }

  async function addCategory(name: string): Promise<Category> {
    const slug = name
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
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
    if (isDemo) setCategories([...addedCategories, category]);
    else await setDoc(doc(getFirebase().db, "categories", slug), category);
    return category;
  }

  async function setOrderStatus(order: Order, status: OrderStatus) {
    if (!isDemo) {
      await postJson(`/api/admin/orders/${order.id}`, "PATCH", { status });
      return;
    }
    const effect = stockEffect(order.status, status);
    if (effect !== 0) {
      const next = storedProducts().map((p) => {
        const line = order.lines.find((l) => l.productId === p.id);
        if (!line) return p;
        const stock = p.stock + effect * line.quantity;
        if (stock < 0) throw new Error(`No hay stock suficiente de ${line.name}.`);
        return { ...p, stock };
      });
      demo.setProducts(next);
    }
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
        ((fields.phone && u.phone === fields.phone) || (fields.email && u.email === fields.email)),
    );
    if (clash) throw new Error(`El teléfono o correo ya pertenece a ${clash.displayName}.`);
    const current = demo.users.find((u) => u.id === id);
    const user: UserProfile = {
      ...current,
      ...fields,
      id: id ?? `demo-${Date.now()}`,
      favoriteProductIds: current?.favoriteProductIds ?? [],
      createdAt: current?.createdAt ?? Date.now(),
    };
    demo.setUsers([...demo.userChanges.filter((u) => u.id !== user.id), user]);
    if (pin) demo.setPins({ ...demo.pins, [user.id]: pin });
  }

  return {
    isDemo,
    loading: data.loading,
    failed: data.failed,
    settings,
    categories: allCategories,
    products: data.products,
    costs: data.costs,
    users: data.users,
    orders: data.orders,
    saveProduct,
    deleteProduct,
    nextEan,
    addCategory,
    setOrderStatus,
    saveCustomer,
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
