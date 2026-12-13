import { NextRequest, connection } from "next/server";
import { z } from "zod";
import { handleApiError, jsonNoStore } from "@/lib/api-utils";
import { createCustomer, listCustomers } from "@/lib/repositories/customers";

const purchaseSchema = z.object({
  productId: z.string().nullable().optional(),
  productName: z.string().trim().min(1, "Vui lòng chọn hoặc nhập tên sản phẩm."),
  unitPrice: z.coerce.number().min(0, "Giá tiền sản phẩm phải lớn hơn hoặc bằng 0."),
  quantity: z.coerce.number().int().min(1, "Số lượng tối thiểu là 1.").default(1),
  purchasedAt: z.string().optional(),
  note: z.string().optional(),
});

const createCustomerSchema = z.object({
  name: z.string().trim().min(1, "Vui lòng nhập tên khách hàng."),
  phone: z.string().trim().min(1, "Vui lòng nhập số điện thoại."),
  address: z.string().optional().default(""),
  purchases: z.array(purchaseSchema).optional().default([]),
});

export async function GET(request: NextRequest) {
  try {
    await connection();
    const params = request.nextUrl.searchParams;
    const q = params.get("q") ?? undefined;
    const productFilter = params.get("product") ?? undefined;

    const customers = await listCustomers({ q, productFilter });
    return jsonNoStore({ customers });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createCustomerSchema.parse(body);
    const customer = await createCustomer(parsed);
    return jsonNoStore({ customer }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
