"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import {
  PurchaseRowDraft,
  PurchaseRowsEditor,
  createEmptyPurchaseRow,
  validatePurchaseDrafts,
} from "@/components/customers/PurchaseRowsEditor";
import { getErrorMessage } from "@/lib/errors";
import { addCustomerPurchases } from "@/lib/repositories/customers";
import { CustomerDTO, ProductDTO } from "@/types";

interface QuickPurchaseModalProps {
  open: boolean;
  onClose: () => void;
  customer: CustomerDTO;
  products: ProductDTO[];
  onAdded: (customer: CustomerDTO) => void;
}

export function QuickPurchaseModal({
  open,
  onClose,
  customer,
  products,
  onAdded,
}: QuickPurchaseModalProps) {
  const [rows, setRows] = useState<PurchaseRowDraft[]>(() => [
    createEmptyPurchaseRow(),
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const validation = validatePurchaseDrafts(rows, true);
    if (!validation.valid) {
      setError(validation.error);
      return;
    }

    setSubmitting(true);
    try {
      const updated = await addCustomerPurchases(
        customer.id,
        validation.purchases,
        customer,
        products
      );

      onAdded(updated);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Không thể thêm lượt mua mới."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Ghi nhận lượt mua thêm"
      description={`Khách hàng: ${customer.name} · SĐT: ${customer.phone}`}
      size="xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Hủy
          </button>
          <button
            type="submit"
            form="quick-purchase-form"
            disabled={submitting}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {submitting ? "Đang lưu..." : "Lưu lượt mua"}
          </button>
        </>
      }
    >
      <form id="quick-purchase-form" onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        <PurchaseRowsEditor
          rows={rows}
          onChange={setRows}
          products={products}
          title="Chọn sản phẩm khách mua thêm"
          allowEmpty={false}
        />
      </form>
    </Modal>
  );
}
