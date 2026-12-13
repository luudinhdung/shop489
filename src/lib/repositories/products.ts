import { Product as PrismaProduct } from "@prisma/client";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/api-utils";
import { normalizeSearchText, parseJsonSafe } from "@/lib/format";
import { listProductFields } from "@/lib/repositories/productFields";
import { CustomDataMap, ProductDTO, ProductFieldDTO } from "@/types";

function mapProduct(row: PrismaProduct): ProductDTO {
  const customData = parseJsonSafe<CustomDataMap>(row.customData, {});
  return {
    id: row.id,
    name: row.name,
    price: Number(row.price),
    customData,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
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
      const str = String(rawValue).trim();
      result[field.key] = str;
    } else if (field.type === "select") {
      const str = String(rawValue).trim();
      result[field.key] = str;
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

export async function listProducts(filter?: ListProductsFilter): Promise<ProductDTO[]> {
  const rows = await prisma.product.findMany({
    orderBy: [{ createdAt: "desc" }],
  });

  let products = rows.map(mapProduct);

  if (filter?.minPrice !== undefined && Number.isFinite(filter.minPrice)) {
    products = products.filter((p) => p.price >= filter.minPrice!);
  }

  if (filter?.maxPrice !== undefined && Number.isFinite(filter.maxPrice)) {
    products = products.filter((p) => p.price <= filter.maxPrice!);
  }

  if (filter?.fieldFilters) {
    for (const [key, expectedValue] of Object.entries(filter.fieldFilters)) {
      const target = expectedValue.trim();
      if (!target) continue;
      products = products.filter((p) => {
        const val = p.customData[key];
        return val !== null && val !== undefined && String(val).trim() === target;
      });
    }
  }

  if (filter?.q && filter.q.trim()) {
    const keyword = normalizeSearchText(filter.q);
    products = products.filter((product) => {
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

  return products;
}

export async function getProductById(id: string): Promise<ProductDTO | null> {
  const row = await prisma.product.findUnique({ where: { id } });
  return row ? mapProduct(row) : null;
}

export interface SaveProductInput {
  name: string;
  price: number;
  customData?: Record<string, unknown>;
}

export async function createProduct(input: SaveProductInput): Promise<ProductDTO> {
  const name = input.name.trim();
  if (!name) {
    throw new AppError("Vui lòng nhập tên sản phẩm.", 400);
  }
  if (!Number.isFinite(input.price) || input.price < 0) {
    throw new AppError("Giá bán phải là số không âm.", 400);
  }

  const fields = await listProductFields();
  const normalizedCustom = validateAndNormalizeCustomData(input.customData, fields);

  const created = await prisma.product.create({
    data: {
      name,
      price: input.price,
      customData: JSON.stringify(normalizedCustom),
    },
  });

  return mapProduct(created);
}

export async function updateProduct(
  id: string,
  input: SaveProductInput
): Promise<ProductDTO> {
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError("Không tìm thấy sản phẩm.", 404);
  }

  const name = input.name.trim();
  if (!name) {
    throw new AppError("Vui lòng nhập tên sản phẩm.", 400);
  }
  if (!Number.isFinite(input.price) || input.price < 0) {
    throw new AppError("Giá bán phải là số không âm.", 400);
  }

  const fields = await listProductFields();
  const normalizedCustom = validateAndNormalizeCustomData(input.customData, fields);

  const updated = await prisma.product.update({
    where: { id },
    data: {
      name,
      price: input.price,
      customData: JSON.stringify(normalizedCustom),
    },
  });

  return mapProduct(updated);
}

export async function deleteProduct(id: string): Promise<{ deletedId: string }> {
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError("Không tìm thấy sản phẩm để xóa.", 404);
  }

  await prisma.product.delete({ where: { id } });
  return { deletedId: id };
}
