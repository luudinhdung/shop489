import { NextRequest, connection } from "next/server";
import { z } from "zod";
import { handleApiError, jsonNoStore } from "@/lib/api-utils";
import {
  createProductField,
  listProductFields,
  reorderProductFields,
} from "@/lib/repositories/productFields";
import { PRODUCT_FIELD_TYPES } from "@/types";

const createFieldSchema = z.object({
  name: z.string().trim().min(1, "Vui lòng nhập tên trường."),
  type: z.enum(PRODUCT_FIELD_TYPES, {
    message: "Kiểu dữ liệu không hợp lệ.",
  }),
  options: z.array(z.string()).optional(),
  required: z.boolean().optional(),
});

const reorderSchema = z.object({
  orderedIds: z.array(z.string().min(1)).min(1, "Danh sách sắp xếp không hợp lệ."),
});

export async function GET() {
  try {
    await connection();
    const fields = await listProductFields();
    return jsonNoStore({ fields });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createFieldSchema.parse(body);
    const field = await createProductField(parsed);
    return jsonNoStore({ field }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = reorderSchema.parse(body);
    const fields = await reorderProductFields(parsed.orderedIds);
    return jsonNoStore({ fields });
  } catch (error) {
    return handleApiError(error);
  }
}
