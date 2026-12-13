import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { handleApiError, jsonNoStore } from "@/lib/api-utils";

export async function GET() {
  await connection();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return jsonNoStore({
      ok: true,
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
