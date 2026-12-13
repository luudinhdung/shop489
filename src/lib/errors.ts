export class AppError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "AppError";
    this.status = status;
  }
}

export interface PostgrestLikeError {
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

export function getErrorMessage(
  error: unknown,
  fallback = "Đã xảy ra lỗi. Vui lòng thử lại."
): string {
  if (error instanceof AppError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
