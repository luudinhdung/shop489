import { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError, jsonNoStore } from "@/lib/api-utils";
import { addCustomerPurchases } from "@/lib/repositories/customers";

const purchaseSchema = z.object({
  productId: z.string().nullable().optional(),
  productName: z.string().trim().min(1, "Vui lòng chọn hoặc nhập tên sản phẩm."),
  unitPrice: z.coerce.number().min(0, "Giá tiền sản phẩm phải lớn hơn hoặc bằng 0."),
  quantity: z.coerce.number().int().min(1, "Số lượng tối thiểu là 1.").default(1),
  purchasedAt: z.string().optional(),
  note: z.string().optional(),
});

const addPurchasesSchema = z.object({
  purchases: z.array(purchaseSchema).min(1, "Vui lòng chọn ít nhất 1 sản phẩm."),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = addPurchasesSchema.parse(body);
    const customer = await addCustomerPurchases(id, parsed.purchases);
    return jsonNoStore({ customer }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
