import {
  Customer as PrismaCustomer,
  CustomerPurchase as PrismaCustomerPurchase,
} from "@prisma/client";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/api-utils";
import { normalizeSearchText } from "@/lib/format";
import { CustomerDTO, CustomerPurchaseDTO, PurchaseInput } from "@/types";

type CustomerWithPurchases = PrismaCustomer & {
  purchases: PrismaCustomerPurchase[];
};

function mapPurchase(row: PrismaCustomerPurchase): CustomerPurchaseDTO {
  const unitPrice = Number(row.unitPrice);
  return {
    id: row.id,
    customerId: row.customerId,
    productId: row.productId,
    productName: row.productName,
    unitPrice,
    quantity: row.quantity,
    lineTotal: unitPrice * row.quantity,
    purchasedAt: row.purchasedAt.toISOString(),
    note: row.note,
    createdAt: row.createdAt.toISOString(),
  };
}

function mapCustomer(row: CustomerWithPurchases): CustomerDTO {
  const purchases = row.purchases.map(mapPurchase);
  const totalSpent = purchases.reduce((sum, item) => sum + item.lineTotal, 0);
  const totalItems = purchases.reduce((sum, item) => sum + item.quantity, 0);

  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    address: row.address,
    purchases,
    totalSpent,
    totalItems,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function parsePurchaseDate(value?: string): Date {
  if (!value || !value.trim()) {
    return new Date();
  }
  const trimmed = value.trim();
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnlyMatch) {
    const [, y, m, d] = dateOnlyMatch;
    return new Date(Number(y), Number(m) - 1, Number(d), 12, 0, 0);
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

async function normalizePurchases(purchases: PurchaseInput[]) {
  const productIds = Array.from(
    new Set(purchases.map((p) => p.productId).filter((id): id is string => Boolean(id)))
  );

  const productsById = new Map<string, { id: string; name: string; price: number }>();
  if (productIds.length > 0) {
    const rows = await prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, name: true, price: true },
    });
    for (const row of rows) {
      productsById.set(row.id, {
        id: row.id,
        name: row.name,
        price: Number(row.price),
      });
    }
  }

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
      productId: linkedProduct ? linkedProduct.id : null,
      productName,
      unitPrice,
      quantity,
      purchasedAt: parsePurchaseDate(item.purchasedAt),
      note: (item.note ?? "").trim(),
    };
  });
}

export interface ListCustomersFilter {
  q?: string;
  productFilter?: string;
}

export async function listCustomers(filter?: ListCustomersFilter): Promise<CustomerDTO[]> {
  const rows = await prisma.customer.findMany({
    include: {
      purchases: {
        orderBy: [{ purchasedAt: "desc" }, { createdAt: "desc" }],
      },
    },
    orderBy: [{ createdAt: "desc" }],
  });

  let customers = rows.map(mapCustomer);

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
  const row = await prisma.customer.findUnique({
    where: { id },
    include: {
      purchases: {
        orderBy: [{ purchasedAt: "desc" }, { createdAt: "desc" }],
      },
    },
  });
  return row ? mapCustomer(row) : null;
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

  const normalizedPurchases = await normalizePurchases(input.purchases ?? []);

  const created = await prisma.customer.create({
    data: {
      name,
      phone,
      address,
      purchases: {
        create: normalizedPurchases,
      },
    },
    include: {
      purchases: {
        orderBy: [{ purchasedAt: "desc" }, { createdAt: "desc" }],
      },
    },
  });

  return mapCustomer(created);
}

export async function updateCustomer(
  id: string,
  input: SaveCustomerInput
): Promise<CustomerDTO> {
  const existing = await prisma.customer.findUnique({ where: { id } });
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
    input.purchases !== undefined ? await normalizePurchases(input.purchases) : undefined;

  const updated = await prisma.$transaction(async (tx) => {
    if (normalizedPurchases !== undefined) {
      await tx.customerPurchase.deleteMany({ where: { customerId: id } });
    }

    return tx.customer.update({
      where: { id },
      data: {
        name,
        phone,
        address,
        ...(normalizedPurchases !== undefined
          ? {
              purchases: {
                create: normalizedPurchases,
              },
            }
          : {}),
      },
      include: {
        purchases: {
          orderBy: [{ purchasedAt: "desc" }, { createdAt: "desc" }],
        },
      },
    });
  });

  return mapCustomer(updated);
}

export async function addCustomerPurchases(
  customerId: string,
  purchases: PurchaseInput[]
): Promise<CustomerDTO> {
  const existing = await prisma.customer.findUnique({ where: { id: customerId } });
  if (!existing) {
    throw new AppError("Không tìm thấy khách hàng.", 404);
  }
  if (purchases.length === 0) {
    throw new AppError("Vui lòng chọn ít nhất 1 sản phẩm.", 400);
  }

  const normalizedPurchases = await normalizePurchases(purchases);

  await prisma.customerPurchase.createMany({
    data: normalizedPurchases.map((item) => ({
      ...item,
      customerId,
    })),
  });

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
  const existing = await prisma.customerPurchase.findFirst({
    where: { id: purchaseId, customerId },
  });
  if (!existing) {
    throw new AppError("Không tìm thấy lượt mua cần xóa.", 404);
  }

  await prisma.customerPurchase.delete({ where: { id: purchaseId } });

  const updated = await getCustomerById(customerId);
  if (!updated) {
    throw new AppError("Không tìm thấy khách hàng.", 404);
  }
  return updated;
}

export async function deleteCustomer(id: string): Promise<{ deletedId: string }> {
  const existing = await prisma.customer.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError("Không tìm thấy khách hàng để xóa.", 404);
  }

  await prisma.customer.delete({ where: { id } });
  return { deletedId: id };
}
