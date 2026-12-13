import { NextRequest, connection } from "next/server";
import { z } from "zod";
import { AppError, handleApiError, jsonNoStore } from "@/lib/api-utils";
import {
  deleteCustomer,
  getCustomerById,
  updateCustomer,
} from "@/lib/repositories/customers";

const purchaseSchema = z.object({
  productId: z.string().nullable().optional(),
  productName: z.string().trim().min(1, "Vui lòng chọn hoặc nhập tên sản phẩm."),
  unitPrice: z.coerce.number().min(0, "Giá tiền sản phẩm phải lớn hơn hoặc bằng 0."),
  quantity: z.coerce.number().int().min(1, "Số lượng tối thiểu là 1.").default(1),
  purchasedAt: z.string().optional(),
  note: z.string().optional(),
});

const updateCustomerSchema = z.object({
  name: z.string().trim().min(1, "Vui lòng nhập tên khách hàng."),
  phone: z.string().trim().min(1, "Vui lòng nhập số điện thoại."),
  address: z.string().optional().default(""),
  purchases: z.array(purchaseSchema).optional(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await connection();
    const { id } = await context.params;
    const customer = await getCustomerById(id);
    if (!customer) {
      throw new AppError("Không tìm thấy khách hàng.", 404);
    }
    return jsonNoStore({ customer });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateCustomerSchema.parse(body);
    const customer = await updateCustomer(id, parsed);
    return jsonNoStore({ customer });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const result = await deleteCustomer(id);
    return jsonNoStore(result);
  } catch (error) {
    return handleApiError(error);
  }
}
