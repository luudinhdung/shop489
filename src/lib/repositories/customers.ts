import { AppError, throwIfSupabaseError } from "@/lib/api-utils";
import { normalizeSearchText } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { CustomerDTO, CustomerPurchaseDTO, PurchaseInput } from "@/types";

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

async function normalizePurchases(customerId: string, purchases: PurchaseInput[]) {
  const productIds = Array.from(
    new Set(purchases.map((p) => p.productId).filter((id): id is string => Boolean(id)))
  );

  const productsById = new Map<string, { id: string; name: string; price: number }>();
  if (productIds.length > 0) {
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
      id: crypto.randomUUID(),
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

export async function listCustomers(filter?: ListCustomersFilter): Promise<CustomerDTO[]> {
  const { data, error } = await supabase
    .from("customers")
    .select("*, purchases:customer_purchases(*)")
    .order("createdAt", { ascending: false });

  throwIfSupabaseError(error, "Không thể tải danh sách khách hàng.");
  let customers = ((data ?? []) as CustomerRow[]).map(mapCustomer);

  if (filter?.productFilter && filter.productFilter.trim()) {
    const targetRaw = filter.productFilter.trim();
    const targetNorm = normalizeSearchText(targetRaw);
    customers = customers.filter((customer) =>
      customer.purchases.some(
        (p) =>
          p.productId === targetRaw || normalizeSearchText(p.productName) === targetNorm
      )
    );
  }

  if (filter?.q && filter.q.trim()) {
    const keyword = normalizeSearchText(filter.q);
    customers = customers.filter((customer) => {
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

  return customers;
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

export async function createCustomer(input: SaveCustomerInput): Promise<CustomerDTO> {
  const name = input.name.trim();
  const phone = input.phone.trim();
  const address = (input.address ?? "").trim();

  if (!name) {
    throw new AppError("Vui lòng nhập tên khách hàng.", 400);
  }
  if (!phone) {
    throw new AppError("Vui lòng nhập số điện thoại khách hàng.", 400);
  }

  const customerId = crypto.randomUUID();
  const normalizedPurchases = await normalizePurchases(customerId, input.purchases ?? []);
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

  const created = await getCustomerById(customerId);
  if (!created) {
    throw new AppError("Không thể đọc lại thông tin khách hàng vừa tạo.", 500);
  }
  return created;
}

export async function updateCustomer(
  id: string,
  input: SaveCustomerInput
): Promise<CustomerDTO> {
  const existing = await getCustomerById(id);
  if (!existing) {
    throw new AppError("Không tìm thấy khách hàng.", 404);
  }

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
      ? await normalizePurchases(id, input.purchases)
      : undefined;

  const { error: updErr } = await supabase
    .from("customers")
    .update({
      name,
      phone,
      address,
      updatedAt: new Date().toISOString(),
    })
    .eq("id", id);
  throwIfSupabaseError(updErr, "Không thể cập nhật thông tin khách hàng.");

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
  }

  const updated = await getCustomerById(id);
  if (!updated) {
    throw new AppError("Không tìm thấy khách hàng.", 404);
  }
  return updated;
}

export async function addCustomerPurchases(
  customerId: string,
  purchases: PurchaseInput[]
): Promise<CustomerDTO> {
  const existing = await getCustomerById(customerId);
  if (!existing) {
    throw new AppError("Không tìm thấy khách hàng.", 404);
  }
  if (purchases.length === 0) {
    throw new AppError("Vui lòng chọn ít nhất 1 sản phẩm.", 400);
  }

  const normalizedPurchases = await normalizePurchases(customerId, purchases);
  const { error } = await supabase
    .from("customer_purchases")
    .insert(normalizedPurchases);
  throwIfSupabaseError(error, "Không thể thêm lượt mua mới.");

  const updated = await getCustomerById(customerId);
  if (!updated) {
    throw new AppError("Không tìm thấy khách hàng.", 404);
  }
  return updated;
}

export async function deleteCustomerPurchase(
  customerId: string,
  purchaseId: string
): Promise<CustomerDTO> {
  const { data: existing, error: findErr } = await supabase
    .from("customer_purchases")
    .select("id")
    .eq("id", purchaseId)
    .eq("customerId", customerId)
    .maybeSingle();

  throwIfSupabaseError(findErr);
  if (!existing) {
    throw new AppError("Không tìm thấy lượt mua cần xóa.", 404);
  }

  const { error: delErr } = await supabase
    .from("customer_purchases")
    .delete()
    .eq("id", purchaseId);
  throwIfSupabaseError(delErr, "Không thể xóa lượt mua.");

  const updated = await getCustomerById(customerId);
  if (!updated) {
    throw new AppError("Không tìm thấy khách hàng.", 404);
  }
  return updated;
}

export async function deleteCustomer(id: string): Promise<{ deletedId: string }> {
  const existing = await getCustomerById(id);
  if (!existing) {
    throw new AppError("Không tìm thấy khách hàng để xóa.", 404);
  }

  const { error } = await supabase.from("customers").delete().eq("id", id);
  throwIfSupabaseError(error, "Không thể xóa khách hàng.");
  return { deletedId: id };
}
