import { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError, jsonNoStore } from "@/lib/api-utils";
import {
  deleteProductField,
  updateProductField,
} from "@/lib/repositories/productFields";
import { PRODUCT_FIELD_TYPES } from "@/types";

const updateFieldSchema = z.object({
  name: z.string().trim().min(1, "Tên trường không được để trống.").optional(),
  type: z.enum(PRODUCT_FIELD_TYPES).optional(),
  options: z.array(z.string()).optional(),
  required: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateFieldSchema.parse(body);
    const field = await updateProductField(id, parsed);
    return jsonNoStore({ field });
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
    const result = await deleteProductField(id);
    return jsonNoStore(result);
  } catch (error) {
    return handleApiError(error);
  }
}
