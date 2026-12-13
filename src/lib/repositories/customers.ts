import { AppError, throwIfSupabaseError } from "@/lib/errors";
import { generateId, normalizeSearchText } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { CustomerDTO, CustomerPurchaseDTO, ProductDTO, PurchaseInput } from "@/types";

interface CustomerPurchaseRow {
  id: string;
  customerId: string;
  productId: string | null;
  productName: string;
  unitPrice: number | string;
  quantity: number;
  purchasedAt: string;
  note: string;
  createdAt: string;
}

interface CustomerRow {
  id: string;
  name: string;
  phone: string;
  address: string;
  createdAt: string;
  updatedAt: string;
  purchases?: CustomerPurchaseRow[];
}

function mapPurchase(row: CustomerPurchaseRow): CustomerPurchaseDTO {
  const unitPrice = Number(row.unitPrice);
  const quantity = Number(row.quantity) || 1;
  return {
    id: row.id,
    customerId: row.customerId,
    productId: row.productId,
    productName: row.productName,
    unitPrice,
    quantity,
    lineTotal: unitPrice * quantity,
    purchasedAt: new Date(row.purchasedAt).toISOString(),
    note: row.note ?? "",
    createdAt: new Date(row.createdAt).toISOString(),
  };
}

function mapCustomer(row: CustomerRow): CustomerDTO {
  const purchases = (row.purchases ?? [])
    .map(mapPurchase)
    .sort((a, b) => {
      const diffPurchased =
        new Date(b.purchasedAt).getTime() - new Date(a.purchasedAt).getTime();
      if (diffPurchased !== 0) return diffPurchased;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  const totalSpent = purchases.reduce((sum, item) => sum + item.lineTotal, 0);
  const totalItems = purchases.reduce((sum, item) => sum + item.quantity, 0);

  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    address: row.address ?? "",
    purchases,
    totalSpent,
    totalItems,
    createdAt: new Date(row.createdAt).toISOString(),
    updatedAt: new Date(row.updatedAt).toISOString(),
  };
}

function parsePurchaseDate(value?: string): string {
  if (!value || !value.trim()) {
    return new Date().toISOString();
  }
  const trimmed = value.trim();
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnlyMatch) {
    const [, y, m, d] = dateOnlyMatch;
    return new Date(Number(y), Number(m) - 1, Number(d), 12, 0, 0).toISOString();
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

async function normalizePurchases(
  customerId: string,
  purchases: PurchaseInput[],
  knownProducts?: ProductDTO[]
): Promise<CustomerPurchaseRow[]> {
  const productIds = Array.from(
    new Set(purchases.map((p) => p.productId).filter((id): id is string => Boolean(id)))
  );

  const productsById = new Map<string, { id: string; name: string; price: number }>();
  if (productIds.length > 0) {
    if (knownProducts) {
      for (const p of knownProducts) {
        if (productIds.includes(p.id)) {
          productsById.set(p.id, { id: p.id, name: p.name, price: p.price });
        }
      }
    } else {
      const { data: rows, error } = await supabase
        .from("products")
        .select("id, name, price")
        .in("id", productIds);
      throwIfSupabaseError(error);
      for (const row of (rows ?? []) as { id: string; name: string; price: number | string }[]) {
        productsById.set(row.id, {
          id: row.id,
          name: row.name,
          price: Number(row.price),
        });
      }
    }
  }

  const now = new Date().toISOString();
  return purchases.map((item, idx) => {
    const linkedProduct = item.productId ? productsById.get(item.productId) : undefined;
    const productName = (item.productName?.trim() || linkedProduct?.name || "").trim();
    if (!productName) {
      throw new AppError(`Dòng sản phẩm #${idx + 1} chưa có tên sản phẩm.`, 400);
    }

    const unitPrice = Number.isFinite(item.unitPrice)
      ? item.unitPrice
      : linkedProduct?.price ?? 0;
    if (unitPrice < 0) {
      throw new AppError(`Giá tiền của "${productName}" không được âm.`, 400);
    }

    const quantity = Math.max(1, Math.floor(Number(item.quantity) || 1));

    return {
      id: generateId(),
      customerId,
      productId: linkedProduct ? linkedProduct.id : null,
      productName,
      unitPrice,
      quantity,
      purchasedAt: parsePurchaseDate(item.purchasedAt),
      note: (item.note ?? "").trim(),
      createdAt: now,
    };
  });
}

export interface ListCustomersFilter {
  q?: string;
  productFilter?: string;
}

export function filterCustomersLocally(
  customers: CustomerDTO[],
  filter?: ListCustomersFilter
): CustomerDTO[] {
  let result = customers;

  if (filter?.productFilter && filter.productFilter.trim()) {
    const targetRaw = filter.productFilter.trim();
    const targetNorm = normalizeSearchText(targetRaw);
    result = result.filter((customer) =>
      customer.purchases.some(
        (p) =>
          p.productId === targetRaw || normalizeSearchText(p.productName) === targetNorm
      )
    );
  }

  if (filter?.q && filter.q.trim()) {
    const keyword = normalizeSearchText(filter.q);
    result = result.filter((customer) => {
      if (
        normalizeSearchText(customer.name).includes(keyword) ||
        normalizeSearchText(customer.phone).includes(keyword) ||
        normalizeSearchText(customer.address).includes(keyword)
      ) {
        return true;
      }
      return customer.purchases.some((p) =>
        normalizeSearchText(p.productName).includes(keyword)
      );
    });
  }

  return result;
}

export async function listCustomers(filter?: ListCustomersFilter): Promise<CustomerDTO[]> {
  const { data, error } = await supabase
    .from("customers")
    .select("*, purchases:customer_purchases(*)")
    .order("createdAt", { ascending: false });

  throwIfSupabaseError(error, "Không thể tải danh sách khách hàng.");
  const customers = ((data ?? []) as CustomerRow[]).map(mapCustomer);
  return filterCustomersLocally(customers, filter);
}

export async function getCustomerById(id: string): Promise<CustomerDTO | null> {
  const { data, error } = await supabase
    .from("customers")
    .select("*, purchases:customer_purchases(*)")
    .eq("id", id)
    .maybeSingle();

  throwIfSupabaseError(error);
  return data ? mapCustomer(data as CustomerRow) : null;
}

export interface SaveCustomerInput {
  name: string;
  phone: string;
  address?: string;
  purchases?: PurchaseInput[];
}

export async function createCustomer(
  input: SaveCustomerInput,
  knownProducts?: ProductDTO[]
): Promise<CustomerDTO> {
  const name = input.name.trim();
  const phone = input.phone.trim();
  const address = (input.address ?? "").trim();

  if (!name) {
    throw new AppError("Vui lòng nhập tên khách hàng.", 400);
  }
  if (!phone) {
    throw new AppError("Vui lòng nhập số điện thoại khách hàng.", 400);
  }

  const customerId = generateId();
  const normalizedPurchases = await normalizePurchases(
    customerId,
    input.purchases ?? [],
    knownProducts
  );
  const now = new Date().toISOString();

  const { error: createErr } = await supabase.from("customers").insert({
    id: customerId,
    name,
    phone,
    address,
    createdAt: now,
    updatedAt: now,
  });
  throwIfSupabaseError(createErr, "Không thể tạo khách hàng mới.");

  if (normalizedPurchases.length > 0) {
    const { error: purchErr } = await supabase
      .from("customer_purchases")
      .insert(normalizedPurchases);
    if (purchErr) {
      await supabase.from("customers").delete().eq("id", customerId);
      throwIfSupabaseError(purchErr, "Không thể lưu danh sách sản phẩm mua.");
    }
  }

  return mapCustomer({
    id: customerId,
    name,
    phone,
    address,
    createdAt: now,
    updatedAt: now,
    purchases: normalizedPurchases,
  });
}

export async function updateCustomer(
  id: string,
  input: SaveCustomerInput,
  knownProducts?: ProductDTO[]
): Promise<CustomerDTO> {
  const name = input.name.trim();
  const phone = input.phone.trim();
  const address = (input.address ?? "").trim();

  if (!name) {
    throw new AppError("Vui lòng nhập tên khách hàng.", 400);
  }
  if (!phone) {
    throw new AppError("Vui lòng nhập số điện thoại khách hàng.", 400);
  }

  const normalizedPurchases =
    input.purchases !== undefined
      ? await normalizePurchases(id, input.purchases, knownProducts)
      : undefined;

  const now = new Date().toISOString();
  const { data: updatedCustomer, error: updErr } = await supabase
    .from("customers")
    .update({
      name,
      phone,
      address,
      updatedAt: now,
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();

  throwIfSupabaseError(updErr, "Không thể cập nhật thông tin khách hàng.");
  if (!updatedCustomer) {
    throw new AppError("Không tìm thấy khách hàng.", 404);
  }

  if (normalizedPurchases !== undefined) {
    const { error: delErr } = await supabase
      .from("customer_purchases")
      .delete()
      .eq("customerId", id);
    throwIfSupabaseError(delErr, "Không thể cập nhật danh sách sản phẩm mua.");

    if (normalizedPurchases.length > 0) {
      const { error: insErr } = await supabase
        .from("customer_purchases")
        .insert(normalizedPurchases);
      throwIfSupabaseError(insErr, "Không thể lưu lại danh sách sản phẩm mua.");
    }

    const row = updatedCustomer as CustomerRow;
    return mapCustomer({
      ...row,
      purchases: normalizedPurchases,
    });
  }

  const updated = await getCustomerById(id);
  if (!updated) {
    throw new AppError("Không tìm thấy khách hàng.", 404);
  }
  return updated;
}

export async function addCustomerPurchases(
  customerId: string,
  purchases: PurchaseInput[],
  knownCustomer?: CustomerDTO,
  knownProducts?: ProductDTO[]
): Promise<CustomerDTO> {
  if (purchases.length === 0) {
    throw new AppError("Vui lòng chọn ít nhất 1 sản phẩm.", 400);
  }

  const normalizedPurchases = await normalizePurchases(
    customerId,
    purchases,
    knownProducts
  );

  if (!knownCustomer) {
    const existing = await getCustomerById(customerId);
    if (!existing) {
      throw new AppError("Không tìm thấy khách hàng.", 404);
    }
    const { error } = await supabase
      .from("customer_purchases")
      .insert(normalizedPurchases);
    throwIfSupabaseError(error, "Không thể thêm lượt mua mới.");

    return mapCustomer({
      id: existing.id,
      name: existing.name,
      phone: existing.phone,
      address: existing.address,
      createdAt: existing.createdAt,
      updatedAt: existing.updatedAt,
      purchases: [
        ...normalizedPurchases,
        ...existing.purchases.map((p) => ({
          id: p.id,
          customerId: p.customerId,
          productId: p.productId,
          productName: p.productName,
          unitPrice: p.unitPrice,
          quantity: p.quantity,
          purchasedAt: p.purchasedAt,
          note: p.note,
          createdAt: p.createdAt,
        })),
      ],
    });
  }

  const { error } = await supabase
    .from("customer_purchases")
    .insert(normalizedPurchases);
  throwIfSupabaseError(error, "Không thể thêm lượt mua mới.");

  const addedDTOs = normalizedPurchases.map(mapPurchase);
  const merged = [...addedDTOs, ...knownCustomer.purchases].sort((a, b) => {
    const diffPurchased =
      new Date(b.purchasedAt).getTime() - new Date(a.purchasedAt).getTime();
    if (diffPurchased !== 0) return diffPurchased;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  return {
    ...knownCustomer,
    purchases: merged,
    totalSpent: merged.reduce((sum, item) => sum + item.lineTotal, 0),
    totalItems: merged.reduce((sum, item) => sum + item.quantity, 0),
  };
}

export async function deleteCustomerPurchase(
  customerId: string,
  purchaseId: string,
  knownCustomer?: CustomerDTO
): Promise<CustomerDTO> {
  const { data: deleted, error: delErr } = await supabase
    .from("customer_purchases")
    .delete()
    .eq("id", purchaseId)
    .eq("customerId", customerId)
    .select("id")
    .maybeSingle();

  throwIfSupabaseError(delErr, "Không thể xóa lượt mua.");
  if (!deleted) {
    throw new AppError("Không tìm thấy lượt mua cần xóa.", 404);
  }

  if (knownCustomer) {
    const remaining = knownCustomer.purchases.filter((p) => p.id !== purchaseId);
    return {
      ...knownCustomer,
      purchases: remaining,
      totalSpent: remaining.reduce((sum, item) => sum + item.lineTotal, 0),
      totalItems: remaining.reduce((sum, item) => sum + item.quantity, 0),
    };
  }

  const updated = await getCustomerById(customerId);
  if (!updated) {
    throw new AppError("Không tìm thấy khách hàng.", 404);
  }
  return updated;
}

export async function deleteCustomer(id: string): Promise<{ deletedId: string }> {
  const { data: deleted, error } = await supabase
    .from("customers")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  throwIfSupabaseError(error, "Không thể xóa khách hàng.");
  if (!deleted) {
    throw new AppError("Không tìm thấy khách hàng để xóa.", 404);
  }
  return { deletedId: id };
}
