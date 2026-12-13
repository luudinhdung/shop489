import { NextRequest, connection } from "next/server";
import { z } from "zod";
import { AppError, handleApiError, jsonNoStore } from "@/lib/api-utils";
import {
  deleteProduct,
  getProductById,
  updateProduct,
} from "@/lib/repositories/products";

const saveProductSchema = z.object({
  name: z.string().trim().min(1, "Vui lòng nhập tên sản phẩm."),
  price: z.coerce.number().min(0, "Giá bán phải lớn hơn hoặc bằng 0."),
  customData: z.record(z.string(), z.unknown()).optional(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await connection();
    const { id } = await context.params;
    const product = await getProductById(id);
    if (!product) {
      throw new AppError("Không tìm thấy sản phẩm.", 404);
    }
    return jsonNoStore({ product });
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
    const parsed = saveProductSchema.parse(body);
    const product = await updateProduct(id, parsed);
    return jsonNoStore({ product });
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
    const result = await deleteProduct(id);
    return jsonNoStore(result);
  } catch (error) {
    return handleApiError(error);
  }
}
