import { NextRequest, connection } from "next/server";
import { z } from "zod";
import { handleApiError, jsonNoStore } from "@/lib/api-utils";
import { createProduct, listProducts } from "@/lib/repositories/products";
import { listProductFields } from "@/lib/repositories/productFields";

const saveProductSchema = z.object({
  name: z.string().trim().min(1, "Vui lòng nhập tên sản phẩm."),
  price: z.coerce.number().min(0, "Giá bán phải lớn hơn hoặc bằng 0."),
  customData: z.record(z.string(), z.unknown()).optional(),
});

export async function GET(request: NextRequest) {
  try {
    await connection();
    const params = request.nextUrl.searchParams;
    const q = params.get("q") ?? undefined;
    const minPriceRaw = params.get("minPrice");
    const maxPriceRaw = params.get("maxPrice");

    const fieldFilters: Record<string, string> = {};
    params.forEach((value, key) => {
      if (key.startsWith("cf_") && value.trim()) {
        fieldFilters[key.slice(3)] = value.trim();
      }
    });

    const minPrice =
      minPriceRaw !== null && minPriceRaw.trim() !== "" ? Number(minPriceRaw) : undefined;
    const maxPrice =
      maxPriceRaw !== null && maxPriceRaw.trim() !== "" ? Number(maxPriceRaw) : undefined;

    const [products, fields] = await Promise.all([
      listProducts({ q, fieldFilters, minPrice, maxPrice }),
      listProductFields(),
    ]);

    return jsonNoStore({ products, fields });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = saveProductSchema.parse(body);
    const product = await createProduct(parsed);
    return jsonNoStore({ product }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
