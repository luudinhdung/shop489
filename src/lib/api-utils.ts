import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class AppError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "AppError";
    this.status = status;
  }
}

export function jsonNoStore<T>(data: T, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

interface PostgrestLikeError {
  code?: string;
  message?: string;
  details?: string;
}

export function throwIfSupabaseError(
  error: PostgrestLikeError | null,
  fallbackMessage = "Lỗi thao tác cơ sở dữ liệu Supabase."
): void {
  if (!error) return;
  if (error.code === "23505") {
    throw new AppError("Dữ liệu bị trùng lặp với bản ghi đã tồn tại.", 409);
  }
  if (error.code === "PGRST116") {
    throw new AppError("Không tìm thấy bản ghi yêu cầu.", 404);
  }
  if (error.code === "23514") {
    throw new AppError("Dữ liệu không hợp lệ theo ràng buộc cơ sở dữ liệu.", 400);
  }
  console.error("[Supabase Error]", error);
  throw new AppError(fallbackMessage, 500);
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
