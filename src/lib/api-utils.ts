import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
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

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2025") {
      return jsonNoStore({ error: "Không tìm thấy bản ghi yêu cầu." }, 404);
    }
    if (error.code === "P2002") {
      return jsonNoStore({ error: "Dữ liệu bị trùng lặp với bản ghi đã tồn tại." }, 409);
    }
  }

  console.error("[API Error]", error);
  return jsonNoStore({ error: "Đã xảy ra lỗi hệ thống. Vui lòng thử lại." }, 500);
}
