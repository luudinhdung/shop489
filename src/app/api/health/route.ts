import { connection } from "next/server";
import { handleApiError, jsonNoStore, throwIfSupabaseError } from "@/lib/api-utils";
import { SUPABASE_URL, supabase } from "@/lib/supabase";

export async function GET() {
  await connection();
  try {
    const { error } = await supabase
      .from("product_fields")
      .select("id", { count: "exact", head: true });
    throwIfSupabaseError(error, "Không thể kết nối tới Supabase.");

    return jsonNoStore({
      ok: true,
      database: "supabase",
      url: SUPABASE_URL,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
