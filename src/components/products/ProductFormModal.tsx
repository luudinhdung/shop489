"use client";

import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { getErrorMessage } from "@/lib/errors";
import { formatCurrencyVND } from "@/lib/format";
import { createProduct, updateProduct } from "@/lib/repositories/products";
import { ProductDTO, ProductFieldDTO } from "@/types";

interface ProductFormModalProps {
  open: boolean;
  onClose: () => void;
  product: ProductDTO | null;
  fields: ProductFieldDTO[];
  onSaved: (product: ProductDTO, isEdit: boolean) => void;
  onOpenFieldManager: () => void;
}

function buildInitialCustomValues(
  product: ProductDTO | null,
  fields: ProductFieldDTO[]
): Record<string, string> {
  const initial: Record<string, string> = {};
  for (const f of fields) {
    const val = product?.customData[f.key];
    initial[f.key] = val !== null && val !== undefined ? String(val) : "";
  }
  return initial;
}

export function ProductFormModal({
  open,
  onClose,
  product,
  fields,
  onSaved,
  onOpenFieldManager,
}: ProductFormModalProps) {
  const [name, setName] = useState(() => product?.name ?? "");
  const [price, setPrice] = useState(() => (product ? String(product.price) : ""));
  const [customValues, setCustomValues] = useState<Record<string, string>>(() =>
    buildInitialCustomValues(product, fields)
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const numericPrice = price.trim() === "" ? 0 : Number(price);

  function getFieldValue(field: ProductFieldDTO): string {
    if (field.key in customValues) {
      return customValues[field.key];
    }
    const existing = product?.customData[field.key];
    return existing !== null && existing !== undefined ? String(existing) : "";
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Vui lòng nhập tên sản phẩm.");
      return;
    }
    if (price.trim() === "" || !Number.isFinite(numericPrice) || numericPrice < 0) {
      setError("Vui lòng nhập giá bán hợp lệ (>= 0).");
      return;
    }

    const payloadCustomData: Record<string, string> = {};
    for (const f of fields) {
      payloadCustomData[f.key] = getFieldValue(f);
    }

    setSubmitting(true);
    try {
      const saved = product
        ? await updateProduct(
            product.id,
            {
              name: name.trim(),
              price: numericPrice,
              customData: payloadCustomData,
            },
            fields
          )
        : await createProduct(
            {
              name: name.trim(),
              price: numericPrice,
              customData: payloadCustomData,
            },
            fields
          );

      onSaved(saved, Boolean(product));
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Không thể lưu sản phẩm."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={product ? "Chỉnh sửa sản phẩm" : "Thêm sản phẩm mới"}
      description="Điền thông tin cơ bản và các trường tùy chỉnh của sản phẩm."
      size="lg"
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
            form="product-form"
            disabled={submitting}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {submitting ? "Đang lưu..." : product ? "Lưu thay đổi" : "Thêm sản phẩm"}
          </button>
        </>
      }
    >
      <form id="product-form" onSubmit={handleSubmit} className="space-y-5">
        {error ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Tên sản phẩm <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Áo thun cotton cổ tròn"
              autoFocus
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Giá bán (VNĐ) <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="VD: 250000"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 tabular-nums placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {price.trim() !== "" && Number.isFinite(numericPrice) && numericPrice >= 0 ? (
              <p className="mt-1 text-xs font-medium text-emerald-600 tabular-nums">
                Hiển thị: {formatCurrencyVND(numericPrice)}
              </p>
            ) : null}
          </div>
        </div>

        <div className="border-t border-slate-200 pt-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-800">
              Trường tùy chỉnh ({fields.length})
            </h3>
            <button
              type="button"
              onClick={onOpenFieldManager}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Thêm / sửa trường
            </button>
          </div>

          {fields.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-center text-xs text-slate-500">
              Chưa có trường tùy chỉnh nào. Bạn có thể bấm{" "}
              <button
                type="button"
                onClick={onOpenFieldManager}
                className="font-semibold text-indigo-600 hover:underline"
              >
                Thêm / sửa trường
              </button>{" "}
              để bổ sung các thông tin như Màu sắc, Size, Ngày nhập...
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {fields.map((field) => {
                const value = getFieldValue(field);
                const updateVal = (v: string) =>
                  setCustomValues((prev) => ({ ...prev, [field.key]: v }));

                return (
                  <div key={field.id}>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      {field.name}{" "}
                      {field.required ? <span className="text-rose-500">*</span> : null}
                    </label>

                    {field.type === "select" ? (
                      <select
                        value={value}
                        onChange={(e) => updateVal(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      >
                        <option value="">-- Chọn {field.name.toLowerCase()} --</option>
                        {field.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                        {value && !field.options.includes(value) ? (
                          <option value={value}>{value} (giá trị cũ)</option>
                        ) : null}
                      </select>
                    ) : field.type === "date" ? (
                      <input
                        type="date"
                        value={value}
                        onChange={(e) => updateVal(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    ) : field.type === "number" ? (
                      <input
                        type="number"
                        step="any"
                        value={value}
                        onChange={(e) => updateVal(e.target.value)}
                        placeholder={`Nhập ${field.name.toLowerCase()}...`}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 tabular-nums placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    ) : (
                      <input
                        type="text"
                        value={value}
                        onChange={(e) => updateVal(e.target.value)}
                        placeholder={`Nhập ${field.name.toLowerCase()}...`}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
}
