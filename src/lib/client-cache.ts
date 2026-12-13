import { CustomerDTO, ProductDTO, ProductFieldDTO } from "@/types";

const STORAGE_KEY = "shop489_cache_v1";

interface CachePayload {
  fields?: ProductFieldDTO[];
  products?: ProductDTO[];
  customers?: CustomerDTO[];
}

let memoryCache: CachePayload = {};
let hydratedFromStorage = false;

function ensureHydrated(): CachePayload {
  if (hydratedFromStorage || typeof window === "undefined") {
    return memoryCache;
  }
  hydratedFromStorage = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CachePayload;
      if (parsed && typeof parsed === "object") {
        memoryCache = {
          fields: Array.isArray(parsed.fields) ? parsed.fields : undefined,
          products: Array.isArray(parsed.products) ? parsed.products : undefined,
          customers: Array.isArray(parsed.customers) ? parsed.customers : undefined,
        };
      }
    }
  } catch {
    // Ignore private mode / malformed storage
  }
  return memoryCache;
}

function persistCache() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryCache));
  } catch {
    // Ignore storage quota errors
  }
}

export function getCachedFields(): ProductFieldDTO[] | null {
  return ensureHydrated().fields ?? null;
}

export function setCachedFields(fields: ProductFieldDTO[]) {
  ensureHydrated();
  memoryCache.fields = fields;
  persistCache();
}

export function getCachedProducts(): ProductDTO[] | null {
  return ensureHydrated().products ?? null;
}

export function setCachedProducts(products: ProductDTO[]) {
  ensureHydrated();
  memoryCache.products = products;
  persistCache();
}

export function getCachedCustomers(): CustomerDTO[] | null {
  return ensureHydrated().customers ?? null;
}

export function setCachedCustomers(customers: CustomerDTO[]) {
  ensureHydrated();
  memoryCache.customers = customers;
  persistCache();
}
