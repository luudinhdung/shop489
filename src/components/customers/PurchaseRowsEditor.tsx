"use client";

import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { formatCurrencyVND, toDateInputValue } from "@/lib/format";
import { ProductDTO, PurchaseInput } from "@/types";

export interface PurchaseRowDraft {
  localId: string;
  productId: string; // "" means manual / unlinked
  productName: string;
  unitPrice: string;
  quantity: string;
  purchasedAt: string;
  note: string;
}

export function createEmptyPurchaseRow(): PurchaseRowDraft {
  return {
    localId: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    productId: "",
    productName: "",
    unitPrice: "",
    quantity: "1",
    purchasedAt: toDateInputValue(),
    note: "",
  };
}

export function validatePurchaseDrafts(
  rows: PurchaseRowDraft[],
  requireAtLeastOne: boolean
): { valid: true; purchases: PurchaseInput[] } | { valid: false; error: string } {
  const nonEmptyRows = rows.filter(
    (r) => r.productId || r.productName.trim() || r.unitPrice.trim()
  );

  if (requireAtLeastOne && nonEmptyRows.length === 0) {
    return { valid: false, error: "Vui lòng chọn hoặc nhập ít nhất 1 sản phẩm." };
  }

  const purchases: PurchaseInput[] = [];
  for (let i = 0; i < nonEmptyRows.length; i += 1) {
    const row = nonEmptyRows[i];
    const name = row.productName.trim();
    if (!name) {
      return {
        valid: false,
        error: `Sản phẩm #${i + 1} chưa được chọn hoặc chưa có tên.`,
      };
    }

    const priceNum = row.unitPrice.trim() === "" ? NaN : Number(row.unitPrice);
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      return {
        valid: false,
        error: `Giá tiền của "${name}" phải là số lớn hơn hoặc bằng 0.`,
      };
    }

    const qtyNum = Math.floor(Number(row.quantity));
    if (!Number.isFinite(qtyNum) || qtyNum < 1) {
      return {
        valid: false,
        error: `Số lượng của "${name}" phải tối thiểu là 1.`,
      };
    }

    purchases.push({
      productId: row.productId || null,
      productName: name,
      unitPrice: priceNum,
      quantity: qtyNum,
      purchasedAt: row.purchasedAt || toDateInputValue(),
      note: row.note.trim(),
    });
  }

  return { valid: true, purchases };
}

interface PurchaseRowsEditorProps {
  rows: PurchaseRowDraft[];
  onChange: (nextRows: PurchaseRowDraft[]) => void;
  products: ProductDTO[];
  title?: string;
  allowEmpty?: boolean;
}

export function PurchaseRowsEditor({
  rows,
  onChange,
  products,
  title = "Sản phẩm mua",
  allowEmpty = true,
}: PurchaseRowsEditorProps) {
  function updateRow(localId: string, patch: Partial<PurchaseRowDraft>) {
    onChange(
      rows.map((row) => (row.localId === localId ? { ...row, ...patch } : row))
    );
  }

  function handleSelectProduct(localId: string, selectedProductId: string) {
    if (!selectedProductId) {
      updateRow(localId, { productId: "" });
      return;
    }
    const found = products.find((p) => p.id === selectedProductId);
    if (!found) {
      updateRow(localId, { productId: "" });
      return;
    }
    updateRow(localId, {
      productId: found.id,
      productName: found.name,
      unitPrice: String(found.price),
    });
  }

  function addRow() {
    onChange([...rows, createEmptyPurchaseRow()]);
  }

  function removeRow(localId: string) {
    const next = rows.filter((r) => r.localId !== localId);
    if (!allowEmpty && next.length === 0) {
      onChange([createEmptyPurchaseRow()]);
    } else {
      onChange(next);
    }
  }

  const grandTotal = rows.reduce((sum, r) => {
    const p = Number(r.unitPrice);
    const q = Number(r.quantity);
    if (!Number.isFinite(p) || !Number.isFinite(q) || p < 0 || q < 1) return sum;
    return sum + p * Math.floor(q);
  }, 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500">
            Chọn từ danh mục Sản phẩm để tự điền giá — bạn vẫn có thể sửa tay giá tiền.
          </p>
        </div>
        <button
          type="button"
          onClick={addRow}
          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
        >
          <Plus className="h-3.5 w-3.5" />
          Thêm sản phẩm
        </button>
      </div>

      {products.length === 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
          Chưa có sản phẩm nào trong danh mục. Bạn có thể sang trang{" "}
          <Link href="/products" className="font-semibold underline">
            Quản lý Sản phẩm
          </Link>{" "}
          để tạo trước, hoặc nhập tay tên & giá sản phẩm bên dưới.
        </div>
      ) : null}

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center text-xs text-slate-500">
          Chưa có sản phẩm nào. Bấm <strong>+ Thêm sản phẩm</strong> để ghi nhận lượt mua.
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((row, idx) => {
            const linkedProduct = row.productId
              ? products.find((p) => p.id === row.productId)
              : undefined;
            const unitPriceNum = Number(row.unitPrice);
            const qtyNum = Math.max(1, Math.floor(Number(row.quantity) || 1));
            const lineTotal =
              Number.isFinite(unitPriceNum) && unitPriceNum >= 0
                ? unitPriceNum * qtyNum
                : 0;
            const priceEdited =
              linkedProduct &&
              row.unitPrice.trim() !== "" &&
              Number.isFinite(unitPriceNum) &&
              unitPriceNum !== linkedProduct.price;

            return (
              <div
                key={row.localId}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500">
                    Sản phẩm #{idx + 1}
                  </span>
                  <div className="flex items-center gap-3">
                    {lineTotal > 0 ? (
                      <span className="text-xs font-semibold text-emerald-700 tabular-nums">
                        Thành tiền: {formatCurrencyVND(lineTotal)}
                      </span>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => removeRow(row.localId)}
                      className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Xóa dòng sản phẩm này"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-6">
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Chọn sản phẩm từ danh mục
                    </label>
                    <select
                      value={row.productId}
                      onChange={(e) => handleSelectProduct(row.localId, e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    >
                      <option value="">-- Nhập tay / sản phẩm ngoài danh mục --</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} — {formatCurrencyVND(p.price)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-6">
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Tên sản phẩm mua <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={row.productName}
                      onChange={(e) =>
                        updateRow(row.localId, { productName: e.target.value })
                      }
                      placeholder="Tự điền khi chọn hoặc nhập tay..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>

                  <div className="sm:col-span-5">
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Giá tiền sản phẩm (VNĐ) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={row.unitPrice}
                      onChange={(e) =>
                        updateRow(row.localId, { unitPrice: e.target.value })
                      }
                      placeholder="VD: 250000"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                    {priceEdited && linkedProduct ? (
                      <p className="mt-0.5 text-[11px] text-amber-600">
                        Giá niêm yết: {formatCurrencyVND(linkedProduct.price)} (đã sửa tay)
                      </p>
                    ) : null}
                  </div>

                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Số lượng
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={row.quantity}
                      onChange={(e) =>
                        updateRow(row.localId, { quantity: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Ngày mua
                    </label>
                    <input
                      type="date"
                      value={row.purchasedAt}
                      onChange={(e) =>
                        updateRow(row.localId, { purchasedAt: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {rows.length > 0 ? (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-sm">
          <span className="font-medium text-emerald-900">Tổng giá trị</span>
          <span className="text-base font-bold text-emerald-700 tabular-nums">
            {formatCurrencyVND(grandTotal)}
          </span>
        </div>
      ) : null}
    </div>
  );
}
