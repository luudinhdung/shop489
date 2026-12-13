import { NextRequest } from "next/server";
import { handleApiError, jsonNoStore } from "@/lib/api-utils";
import { deleteCustomerPurchase } from "@/lib/repositories/customers";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string; purchaseId: string }> }
) {
  try {
    const { id, purchaseId } = await context.params;
    const customer = await deleteCustomerPurchase(id, purchaseId);
    return jsonNoStore({ customer });
  } catch (error) {
    return handleApiError(error);
  }
}
