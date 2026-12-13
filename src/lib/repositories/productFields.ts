import { AppError, throwIfSupabaseError } from "@/lib/errors";
import { generateId, parseJsonSafe, slugifyFieldKey } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import {
  CustomDataMap,
  PRODUCT_FIELD_TYPES,
  ProductFieldDTO,
  ProductFieldType,
} from "@/types";

const RESERVED_KEYS = new Set(["id", "name", "price", "createdat", "updatedat"]);

interface ProductFieldRow {
  id: string;
  name: string;
  key: string;
  type: string;
  options: string;
  required: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

function mapProductField(row: ProductFieldRow): ProductFieldDTO {
  const type = (PRODUCT_FIELD_TYPES as readonly string[]).includes(row.type)
    ? (row.type as ProductFieldType)
    : "text";
  const parsedOptions = parseJsonSafe<unknown>(row.options, []);
  const options = Array.isArray(parsedOptions)
    ? parsedOptions.map((item) => String(item).trim()).filter(Boolean)
    : [];

  return {
    id: row.id,
    name: row.name,
    key: row.key,
    type,
    options,
    required: Boolean(row.required),
    sortOrder: Number(row.sortOrder) || 0,
    createdAt: new Date(row.createdAt).toISOString(),
    updatedAt: new Date(row.updatedAt).toISOString(),
  };
}

function normalizeOptions(type: ProductFieldType, rawOptions?: string[]): string[] {
  if (type !== "select") return [];
  const cleaned = Array.from(
    new Set((rawOptions ?? []).map((item) => item.trim()).filter(Boolean))
  );
  if (cleaned.length === 0) {
    throw new AppError("Trường kiểu 'Danh sách chọn' cần ít nhất 1 lựa chọn.", 400);
  }
  return cleaned;
}

export async function listProductFields(): Promise<ProductFieldDTO[]> {
  const { data, error } = await supabase
    .from("product_fields")
    .select("*")
    .order("sortOrder", { ascending: true })
    .order("createdAt", { ascending: true });

  throwIfSupabaseError(error, "Không thể tải danh sách trường sản phẩm.");
  return ((data ?? []) as ProductFieldRow[]).map(mapProductField);
}

export interface CreateProductFieldInput {
  name: string;
  type: ProductFieldType;
  options?: string[];
  required?: boolean;
}

export async function createProductField(
  input: CreateProductFieldInput,
  knownFields?: ProductFieldDTO[]
): Promise<ProductFieldDTO> {
  const name = input.name.trim();
  if (!name) {
    throw new AppError("Vui lòng nhập tên trường.", 400);
  }

  let existingFields: { name: string; key: string; sortOrder: number }[];
  if (knownFields) {
    existingFields = knownFields;
  } else {
    const { data: existingData, error: existingErr } = await supabase
      .from("product_fields")
      .select("name, key, sortOrder");
    throwIfSupabaseError(existingErr);
    existingFields = (existingData ?? []) as {
      name: string;
      key: string;
      sortOrder: number;
    }[];
  }

  if (existingFields.some((f) => f.name.trim().toLowerCase() === name.toLowerCase())) {
    throw new AppError(`Trường "${name}" đã tồn tại.`, 409);
  }

  const options = normalizeOptions(input.type, input.options);

  const existingKeys = new Set(existingFields.map((f) => f.key));
  let baseKey = slugifyFieldKey(name);
  if (RESERVED_KEYS.has(baseKey)) {
    baseKey = `cf_${baseKey}`;
  }
  let uniqueKey = baseKey;
  let counter = 2;
  while (existingKeys.has(uniqueKey)) {
    uniqueKey = `${baseKey}_${counter}`;
    counter += 1;
  }

  const maxSortOrder = existingFields.reduce(
    (max, item) => (item.sortOrder > max ? item.sortOrder : max),
    -1
  );

  const now = new Date().toISOString();
  const { data: created, error: createErr } = await supabase
    .from("product_fields")
    .insert({
      id: generateId(),
      name,
      key: uniqueKey,
      type: input.type,
      options: JSON.stringify(options),
      required: Boolean(input.required),
      sortOrder: maxSortOrder + 1,
      createdAt: now,
      updatedAt: now,
    })
    .select("*")
    .single();

  throwIfSupabaseError(createErr, "Không thể tạo trường sản phẩm mới.");
  return mapProductField(created as ProductFieldRow);
}

export interface UpdateProductFieldInput {
  name?: string;
  type?: ProductFieldType;
  options?: string[];
  required?: boolean;
  sortOrder?: number;
}

export async function updateProductField(
  id: string,
  input: UpdateProductFieldInput,
  knownFields?: ProductFieldDTO[]
): Promise<ProductFieldDTO> {
  let current: {
    id: string;
    name: string;
    type: string;
    options: string[];
    required: boolean;
    sortOrder: number;
  } | null = null;

  if (knownFields) {
    const found = knownFields.find((f) => f.id === id);
    if (found) {
      current = found;
    }
  }

  if (!current) {
    const { data: currentData, error: findErr } = await supabase
      .from("product_fields")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    throwIfSupabaseError(findErr);
    if (!currentData) {
      throw new AppError("Không tìm thấy trường sản phẩm.", 404);
    }
    const row = currentData as ProductFieldRow;
    current = {
      id: row.id,
      name: row.name,
      type: row.type,
      options: parseJsonSafe<string[]>(row.options, []),
      required: row.required,
      sortOrder: row.sortOrder,
    };
  }

  const nextName = input.name !== undefined ? input.name.trim() : current.name;
  if (!nextName) {
    throw new AppError("Tên trường không được để trống.", 400);
  }

  if (nextName.toLowerCase() !== current.name.trim().toLowerCase()) {
    if (knownFields) {
      if (
        knownFields.some(
          (f) => f.id !== id && f.name.trim().toLowerCase() === nextName.toLowerCase()
        )
      ) {
        throw new AppError(`Trường "${nextName}" đã tồn tại.`, 409);
      }
    } else {
      const { data: others, error: othersErr } = await supabase
        .from("product_fields")
        .select("name")
        .neq("id", id);
      throwIfSupabaseError(othersErr);
      if (
        ((others ?? []) as { name: string }[]).some(
          (f) => f.name.trim().toLowerCase() === nextName.toLowerCase()
        )
      ) {
        throw new AppError(`Trường "${nextName}" đã tồn tại.`, 409);
      }
    }
  }

  const nextType = (input.type ?? current.type) as ProductFieldType;
  const nextOptions = normalizeOptions(
    nextType,
    input.options !== undefined ? input.options : current.options
  );

  const { data: updated, error: updateErr } = await supabase
    .from("product_fields")
    .update({
      name: nextName,
      type: nextType,
      options: JSON.stringify(nextOptions),
      required: input.required !== undefined ? Boolean(input.required) : current.required,
      sortOrder: input.sortOrder !== undefined ? input.sortOrder : current.sortOrder,
      updatedAt: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();

  throwIfSupabaseError(updateErr, "Không thể cập nhật trường sản phẩm.");
  if (!updated) {
    throw new AppError("Không tìm thấy trường sản phẩm.", 404);
  }
  return mapProductField(updated as ProductFieldRow);
}

export async function reorderProductFields(orderedIds: string[]): Promise<ProductFieldDTO[]> {
  if (orderedIds.length === 0) {
    return listProductFields();
  }

  const now = new Date().toISOString();
  const updates = await Promise.all(
    orderedIds.map((id, index) =>
      supabase
        .from("product_fields")
        .update({ sortOrder: index, updatedAt: now })
        .eq("id", id)
    )
  );

  for (const res of updates) {
    throwIfSupabaseError(res.error, "Không thể sắp xếp lại thứ tự trường.");
  }

  return listProductFields();
}

export async function deleteProductField(id: string): Promise<{ deletedId: string }> {
  const { data: deletedField, error: delErr } = await supabase
    .from("product_fields")
    .delete()
    .eq("id", id)
    .select("id, key")
    .maybeSingle();

  throwIfSupabaseError(delErr, "Không thể xóa trường sản phẩm.");
  if (!deletedField) {
    throw new AppError("Không tìm thấy trường sản phẩm để xóa.", 404);
  }
  const field = deletedField as { id: string; key: string };

  // Strip deleted field key from products' customData
  const { data: productsData, error: prodErr } = await supabase
    .from("products")
    .select("id, customData");
  throwIfSupabaseError(prodErr);

  const products = (productsData ?? []) as { id: string; customData: string }[];
  const now = new Date().toISOString();

  await Promise.all(
    products.map(async (product) => {
      const parsed = parseJsonSafe<CustomDataMap>(product.customData, {});
      if (Object.prototype.hasOwnProperty.call(parsed, field.key)) {
        delete parsed[field.key];
        const { error: updErr } = await supabase
          .from("products")
          .update({ customData: JSON.stringify(parsed), updatedAt: now })
          .eq("id", product.id);
        throwIfSupabaseError(updErr);
      }
    })
  );

  return { deletedId: id };
}
