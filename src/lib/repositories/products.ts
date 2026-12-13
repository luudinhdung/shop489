import { AppError, throwIfSupabaseError } from "@/lib/errors";
import { generateId, normalizeSearchText, parseJsonSafe } from "@/lib/format";
import { listProductFields } from "@/lib/repositories/productFields";
import { supabase } from "@/lib/supabase";
import { CustomDataMap, ProductDTO, ProductFieldDTO } from "@/types";

interface ProductRow {
  id: string;
  name: string;
  price: number | string;
  customData: string;
  createdAt: string;
  updatedAt: string;
}

function mapProduct(row: ProductRow): ProductDTO {
  const customData = parseJsonSafe<CustomDataMap>(row.customData, {});
  return {
    id: row.id,
    name: row.name,
    price: Number(row.price),
    customData,
    createdAt: new Date(row.createdAt).toISOString(),
    updatedAt: new Date(row.updatedAt).toISOString(),
  };
}

function validateAndNormalizeCustomData(
  rawInput: Record<string, unknown> | undefined,
  fields: ProductFieldDTO[]
): CustomDataMap {
  const input = rawInput ?? {};
  const result: CustomDataMap = {};

  for (const field of fields) {
    const rawValue = input[field.key];
    const isEmpty =
      rawValue === undefined ||
      rawValue === null ||
      (typeof rawValue === "string" && rawValue.trim() === "");

    if (isEmpty) {
      if (field.required) {
        throw new AppError(`Vui lòng nhập trường bắt buộc "${field.name}".`, 400);
      }
      result[field.key] = null;
      continue;
    }

    if (field.type === "number") {
      const num = typeof rawValue === "number" ? rawValue : Number(String(rawValue).trim());
      if (!Number.isFinite(num)) {
        throw new AppError(`Trường "${field.name}" phải là số hợp lệ.`, 400);
      }
      result[field.key] = num;
    } else if (field.type === "date") {
      result[field.key] = String(rawValue).trim();
    } else if (field.type === "select") {
      result[field.key] = String(rawValue).trim();
    } else {
      result[field.key] = String(rawValue).trim();
    }
  }

  return result;
}

export interface ListProductsFilter {
  q?: string;
  fieldFilters?: Record<string, string>;
  minPrice?: number;
  maxPrice?: number;
}

export function filterProductsLocally(
  products: ProductDTO[],
  filter?: ListProductsFilter
): ProductDTO[] {
  let result = products;

  if (filter?.minPrice !== undefined && Number.isFinite(filter.minPrice)) {
    result = result.filter((p) => p.price >= filter.minPrice!);
  }

  if (filter?.maxPrice !== undefined && Number.isFinite(filter.maxPrice)) {
    result = result.filter((p) => p.price <= filter.maxPrice!);
  }

  if (filter?.fieldFilters) {
    for (const [key, expectedValue] of Object.entries(filter.fieldFilters)) {
      const target = expectedValue.trim();
      if (!target) continue;
      result = result.filter((p) => {
        const val = p.customData[key];
        return val !== null && val !== undefined && String(val).trim() === target;
      });
    }
  }

  if (filter?.q && filter.q.trim()) {
    const keyword = normalizeSearchText(filter.q);
    result = result.filter((product) => {
      if (normalizeSearchText(product.name).includes(keyword)) {
        return true;
      }
      if (String(product.price).includes(keyword)) {
        return true;
      }
      for (const value of Object.values(product.customData)) {
        if (
          value !== null &&
          value !== undefined &&
          normalizeSearchText(String(value)).includes(keyword)
        ) {
          return true;
        }
      }
      return false;
    });
  }

  return result;
}

export async function listProducts(filter?: ListProductsFilter): Promise<ProductDTO[]> {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .order("createdAt", { ascending: false });

  throwIfSupabaseError(error, "Không thể tải danh sách sản phẩm.");
  const products = ((data ?? []) as ProductRow[]).map(mapProduct);
  return filterProductsLocally(products, filter);
}

export async function getProductById(id: string): Promise<ProductDTO | null> {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  throwIfSupabaseError(error);
  return data ? mapProduct(data as ProductRow) : null;
}

export interface SaveProductInput {
  name: string;
  price: number;
  customData?: Record<string, unknown>;
}

export async function createProduct(
  input: SaveProductInput,
  knownFields?: ProductFieldDTO[]
): Promise<ProductDTO> {
  const name = input.name.trim();
  if (!name) {
    throw new AppError("Vui lòng nhập tên sản phẩm.", 400);
  }
  if (!Number.isFinite(input.price) || input.price < 0) {
    throw new AppError("Giá bán phải là số không âm.", 400);
  }

  const fields = knownFields ?? (await listProductFields());
  const normalizedCustom = validateAndNormalizeCustomData(input.customData, fields);

  const now = new Date().toISOString();
  const { data: created, error } = await supabase
    .from("products")
    .insert({
      id: generateId(),
      name,
      price: input.price,
      customData: JSON.stringify(normalizedCustom),
      createdAt: now,
      updatedAt: now,
    })
    .select("*")
    .single();

  throwIfSupabaseError(error, "Không thể tạo sản phẩm mới.");
  return mapProduct(created as ProductRow);
}

export async function updateProduct(
  id: string,
  input: SaveProductInput,
  knownFields?: ProductFieldDTO[]
): Promise<ProductDTO> {
  const name = input.name.trim();
  if (!name) {
    throw new AppError("Vui lòng nhập tên sản phẩm.", 400);
  }
  if (!Number.isFinite(input.price) || input.price < 0) {
    throw new AppError("Giá bán phải là số không âm.", 400);
  }

  const fields = knownFields ?? (await listProductFields());
  const normalizedCustom = validateAndNormalizeCustomData(input.customData, fields);

  const { data: updated, error } = await supabase
    .from("products")
    .update({
      name,
      price: input.price,
      customData: JSON.stringify(normalizedCustom),
      updatedAt: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();

  throwIfSupabaseError(error, "Không thể cập nhật sản phẩm.");
  if (!updated) {
    throw new AppError("Không tìm thấy sản phẩm.", 404);
  }
  return mapProduct(updated as ProductRow);
}

export async function deleteProduct(id: string): Promise<{ deletedId: string }> {
  const { data: deleted, error } = await supabase
    .from("products")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  throwIfSupabaseError(error, "Không thể xóa sản phẩm.");
  if (!deleted) {
    throw new AppError("Không tìm thấy sản phẩm để xóa.", 404);
  }
  return { deletedId: id };
}
