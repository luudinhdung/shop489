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
import { toDateInputValue } from "@/lib/format";
import { createCustomer, updateCustomer } from "@/lib/repositories/customers";
import { CustomerDTO, ProductDTO } from "@/types";

interface CustomerFormModalProps {
  open: boolean;
  onClose: () => void;
  customer: CustomerDTO | null;
  products: ProductDTO[];
  onSaved: (customer: CustomerDTO, isEdit: boolean) => void;
}

function buildInitialPurchaseRows(customer: CustomerDTO | null): PurchaseRowDraft[] {
  if (customer && customer.purchases.length > 0) {
    return customer.purchases.map((p) => ({
      localId: p.id,
      productId: p.productId ?? "",
      productName: p.productName,
      unitPrice: String(p.unitPrice),
      quantity: String(p.quantity),
      purchasedAt: toDateInputValue(p.purchasedAt),
      note: p.note,
    }));
  }
  return [createEmptyPurchaseRow()];
}

export function CustomerFormModal({
  open,
  onClose,
  customer,
  products,
  onSaved,
}: CustomerFormModalProps) {
  const [name, setName] = useState(() => customer?.name ?? "");
  const [phone, setPhone] = useState(() => customer?.phone ?? "");
  const [address, setAddress] = useState(() => customer?.address ?? "");
  const [purchaseRows, setPurchaseRows] = useState<PurchaseRowDraft[]>(() =>
    buildInitialPurchaseRows(customer)
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Vui lòng nhập tên khách hàng.");
      return;
    }
    if (!phone.trim()) {
      setError("Vui lòng nhập số điện thoại.");
      return;
    }

    const validation = validatePurchaseDrafts(purchaseRows, false);
    if (!validation.valid) {
      setError(validation.error);
      return;
    }

    setSubmitting(true);
    try {
      const saved = customer
        ? await updateCustomer(
            customer.id,
            {
              name: name.trim(),
              phone: phone.trim(),
              address: address.trim(),
              purchases: validation.purchases,
            },
            products
          )
        : await createCustomer(
            {
              name: name.trim(),
              phone: phone.trim(),
              address: address.trim(),
              purchases: validation.purchases,
            },
            products
          );

      onSaved(saved, Boolean(customer));
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Không thể lưu thông tin khách hàng."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={customer ? "Chỉnh sửa khách hàng" : "Thêm khách hàng mới"}
      description="Nhập thông tin khách hàng và chọn một hoặc nhiều sản phẩm đã mua."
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
            form="customer-form"
            disabled={submitting}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {submitting ? "Đang lưu..." : customer ? "Lưu thay đổi" : "Lưu khách hàng"}
          </button>
        </>
      }
    >
      <form id="customer-form" onSubmit={handleSubmit} className="space-y-6">
        {error ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Tên khách <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Nguyễn Văn A"
              autoFocus
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Số điện thoại (SĐT) <span className="text-rose-500">*</span>
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="VD: 0912345678"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 tabular-nums placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Địa chỉ
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="VD: 123 Nguyễn Trãi, Thanh Xuân, Hà Nội"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        <div className="border-t border-slate-200 pt-5">
          <PurchaseRowsEditor
            rows={purchaseRows}
            onChange={setPurchaseRows}
            products={products}
            title="Sản phẩm mua & Giá tiền"
            allowEmpty
          />
        </div>
      </form>
    </Modal>
  );
}
