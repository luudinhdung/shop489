import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError, throwIfSupabaseError } from "@/lib/errors";

export { AppError, throwIfSupabaseError };

export function jsonNoStore<T>(data: T, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

export function handleApiError(error: unknown) {
  if (error instanceof AppError) {
    return jsonNoStore({ error: error.message }, error.status);
  }

  if (error instanceof ZodError) {
    const firstIssue = error.issues[0];
    return jsonNoStore(
      {
        error: firstIssue?.message || "Dữ liệu đầu vào không hợp lệ.",
        details: error.issues,
      },
      400
    );
  }

  console.error("[API Error]", error);
  return jsonNoStore({ error: "Đã xảy ra lỗi hệ thống. Vui lòng thử lại." }, 500);
}
