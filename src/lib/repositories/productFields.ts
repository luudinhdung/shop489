import { ProductField as PrismaProductField } from "@prisma/client";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/api-utils";
import { parseJsonSafe, slugifyFieldKey } from "@/lib/format";
import {
  CustomDataMap,
  PRODUCT_FIELD_TYPES,
  ProductFieldDTO,
  ProductFieldType,
} from "@/types";

const RESERVED_KEYS = new Set(["id", "name", "price", "createdat", "updatedat"]);

function mapProductField(row: PrismaProductField): ProductFieldDTO {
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
    required: row.required,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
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
  const rows = await prisma.productField.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return rows.map(mapProductField);
}

export interface CreateProductFieldInput {
  name: string;
  type: ProductFieldType;
  options?: string[];
  required?: boolean;
}

export async function createProductField(
  input: CreateProductFieldInput
): Promise<ProductFieldDTO> {
  const name = input.name.trim();
  if (!name) {
    throw new AppError("Vui lòng nhập tên trường.", 400);
  }

  const existingFields = await prisma.productField.findMany({
    select: { name: true, key: true, sortOrder: true },
  });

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

  const created = await prisma.productField.create({
    data: {
      name,
      key: uniqueKey,
      type: input.type,
      options: JSON.stringify(options),
      required: Boolean(input.required),
      sortOrder: maxSortOrder + 1,
    },
  });

  return mapProductField(created);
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
  input: UpdateProductFieldInput
): Promise<ProductFieldDTO> {
  const current = await prisma.productField.findUnique({ where: { id } });
  if (!current) {
    throw new AppError("Không tìm thấy trường sản phẩm.", 404);
  }

  const nextName = input.name !== undefined ? input.name.trim() : current.name;
  if (!nextName) {
    throw new AppError("Tên trường không được để trống.", 400);
  }

  if (nextName.toLowerCase() !== current.name.trim().toLowerCase()) {
    const others = await prisma.productField.findMany({
      where: { id: { not: id } },
      select: { name: true },
    });
    if (others.some((f) => f.name.trim().toLowerCase() === nextName.toLowerCase())) {
      throw new AppError(`Trường "${nextName}" đã tồn tại.`, 409);
    }
  }

  const nextType = (input.type ?? current.type) as ProductFieldType;
  const currentOptions = parseJsonSafe<string[]>(current.options, []);
  const nextOptions = normalizeOptions(
    nextType,
    input.options !== undefined ? input.options : currentOptions
  );

  const updated = await prisma.productField.update({
    where: { id },
    data: {
      name: nextName,
      type: nextType,
      options: JSON.stringify(nextOptions),
      required: input.required !== undefined ? Boolean(input.required) : current.required,
      sortOrder: input.sortOrder !== undefined ? input.sortOrder : current.sortOrder,
    },
  });

  return mapProductField(updated);
}

export async function reorderProductFields(orderedIds: string[]): Promise<ProductFieldDTO[]> {
  if (orderedIds.length === 0) {
    return listProductFields();
  }

  await prisma.$transaction(
    orderedIds.map((id, index) =>
      prisma.productField.update({
        where: { id },
        data: { sortOrder: index },
      })
    )
  );

  return listProductFields();
}

export async function deleteProductField(id: string): Promise<{ deletedId: string }> {
  const field = await prisma.productField.findUnique({ where: { id } });
  if (!field) {
    throw new AppError("Không tìm thấy trường sản phẩm để xóa.", 404);
  }

  await prisma.$transaction(async (tx) => {
    await tx.productField.delete({ where: { id } });

    const products = await tx.product.findMany({
      select: { id: true, customData: true },
    });

    for (const product of products) {
      const parsed = parseJsonSafe<CustomDataMap>(product.customData, {});
      if (Object.prototype.hasOwnProperty.call(parsed, field.key)) {
        delete parsed[field.key];
        await tx.product.update({
          where: { id: product.id },
          data: { customData: JSON.stringify(parsed) },
        });
      }
    }
  });

  return { deletedId: id };
}
