"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Lock,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  PRODUCT_FIELD_TYPES,
  PRODUCT_FIELD_TYPE_LABELS,
  ProductFieldDTO,
  ProductFieldType,
} from "@/types";

interface FieldManagerModalProps {
  open: boolean;
  onClose: () => void;
  fields: ProductFieldDTO[];
  onFieldsChanged: (nextFields: ProductFieldDTO[], message: string) => void;
}

export function FieldManagerModal({
  open,
  onClose,
  fields,
  onFieldsChanged,
}: FieldManagerModalProps) {
  const [editingField, setEditingField] = useState<ProductFieldDTO | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<ProductFieldType>("text");
  const [options, setOptions] = useState<string[]>([]);
  const [optionDraft, setOptionDraft] = useState("");
  const [required, setRequired] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingTarget, setDeletingTarget] = useState<ProductFieldDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  function resetForm() {
    setEditingField(null);
    setName("");
    setType("text");
    setOptions([]);
    setOptionDraft("");
    setRequired(false);
    setError(null);
  }

  function startEdit(field: ProductFieldDTO) {
    setEditingField(field);
    setName(field.name);
    setType(field.type);
    setOptions(field.options);
    setOptionDraft("");
    setRequired(field.required);
    setError(null);
  }

  function addOptionsFromDraft(raw = optionDraft): string[] {
    const pieces = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (pieces.length === 0) return options;
    const merged = Array.from(new Set([...options, ...pieces]));
    setOptions(merged);
    setOptionDraft("");
    return merged;
  }

  function removeOption(target: string) {
    setOptions((prev) => prev.filter((item) => item !== target));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Vui lòng nhập tên trường.");
      return;
    }

    const finalOptions = type === "select" ? addOptionsFromDraft(optionDraft) : [];
    if (type === "select" && finalOptions.length === 0) {
      setError("Vui lòng thêm ít nhất 1 lựa chọn cho kiểu Danh sách chọn.");
      return;
    }

    setSubmitting(true);
    try {
      const url = editingField
        ? `/api/product-fields/${editingField.id}`
        : "/api/product-fields";
      const method = editingField ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          type,
          options: finalOptions,
          required,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Không thể lưu trường sản phẩm.");
        return;
      }

      const savedField: ProductFieldDTO = data.field;
      const nextFields = editingField
        ? fields.map((f) => (f.id === savedField.id ? savedField : f))
        : [...fields, savedField];

      onFieldsChanged(
        nextFields,
        editingField
          ? `Đã cập nhật trường "${savedField.name}".`
          : `Đã thêm trường mới "${savedField.name}".`
      );
      resetForm();
    } catch {
      setError("Lỗi kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMove(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= fields.length) return;

    const reordered = [...fields];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    setReordering(true);
    setError(null);
    try {
      const res = await fetch("/api/product-fields", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds: reordered.map((f) => f.id) }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Không thể đổi thứ tự trường.");
        return;
      }
      onFieldsChanged(data.fields, "Đã cập nhật thứ tự cột.");
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setReordering(false);
    }
  }

  async function confirmDelete() {
    if (!deletingTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/product-fields/${deletingTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Không thể xóa trường.");
        return;
      }
      const nextFields = fields.filter((f) => f.id !== deletingTarget.id);
      if (editingField?.id === deletingTarget.id) {
        resetForm();
      }
      onFieldsChanged(nextFields, `Đã xóa trường "${deletingTarget.name}".`);
      setDeletingTarget(null);
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <Modal
        open={open}
        onClose={() => {
          resetForm();
          onClose();
        }}
        title="Quản lý trường sản phẩm"
        description="Tự thêm, chỉnh sửa hoặc sắp xếp các cột hiển thị cho toàn bộ danh sách sản phẩm."
        size="lg"
        footer={
          <button
            type="button"
            onClick={() => {
              resetForm();
              onClose();
            }}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Xong
          </button>
        }
      >
        <div className="space-y-6">
          {/* Form thêm / sửa trường */}
          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                {editingField
                  ? `Chỉnh sửa trường "${editingField.name}"`
                  : "Thêm trường tùy chỉnh mới"}
              </h3>
              {editingField ? (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800"
                >
                  Hủy sửa
                </button>
              ) : null}
            </div>

            {error ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {error}
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Tên trường <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="VD: Màu sắc, Size, Ngày nhập, Tồn kho..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Kiểu dữ liệu
                </label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as ProductFieldType)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  {PRODUCT_FIELD_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {PRODUCT_FIELD_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {type === "select" ? (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Các lựa chọn <span className="text-rose-500">*</span>
                  <span className="ml-1 font-normal text-slate-400">
                    (nhập từng mục hoặc cách nhau bằng dấu phẩy)
                  </span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={optionDraft}
                    onChange={(e) => setOptionDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addOptionsFromDraft();
                      }
                    }}
                    placeholder="VD: S, M, L, XL"
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => addOptionsFromDraft()}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Plus className="h-4 w-4" />
                    Thêm
                  </button>
                </div>

                {options.length > 0 ? (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {options.map((opt) => (
                      <span
                        key={opt}
                        className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700"
                      >
                        {opt}
                        <button
                          type="button"
                          onClick={() => removeOption(opt)}
                          className="rounded-full p-0.5 hover:bg-indigo-100"
                          aria-label={`Xóa lựa chọn ${opt}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={required}
                  onChange={(e) => setRequired(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                Bắt buộc nhập khi tạo sản phẩm
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {submitting
                  ? "Đang lưu..."
                  : editingField
                    ? "Cập nhật trường"
                    : "Thêm trường"}
              </button>
            </div>
          </form>

          {/* Danh sách trường hiện có */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Trường cố định (mặc định)
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {[
                { label: "Tên sản phẩm", type: "Chữ (Văn bản)" },
                { label: "Giá bán (VNĐ)", type: "Tiền tệ" },
              ].map((fixed) => (
                <div
                  key={fixed.label}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5"
                >
                  <div>
                    <div className="text-sm font-medium text-slate-800">{fixed.label}</div>
                    <div className="text-xs text-slate-500">{fixed.type}</div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/70 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    <Lock className="h-3 w-3" />
                    Cố định
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Trường tùy chỉnh ({fields.length})
              </h3>
              {fields.length > 0 ? (
                <span className="text-xs text-slate-400">
                  Đổi tên trường không làm mất dữ liệu cũ
                </span>
              ) : null}
            </div>

            {fields.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-6 text-center text-sm text-slate-500">
                Chưa có trường tùy chỉnh nào. Hãy thêm trường mới ở biểu mẫu phía trên.
              </div>
            ) : (
              <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                {fields.map((field, index) => (
                  <li
                    key={field.id}
                    className={`flex items-center justify-between gap-3 px-4 py-3 ${
                      editingField?.id === field.id ? "bg-indigo-50/50" : ""
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-slate-900">{field.name}</span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                          {PRODUCT_FIELD_TYPE_LABELS[field.type]}
                        </span>
                        {field.required ? (
                          <span className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                            Bắt buộc
                          </span>
                        ) : null}
                      </div>
                      {field.type === "select" && field.options.length > 0 ? (
                        <div className="mt-1 truncate text-xs text-slate-500">
                          Lựa chọn: {field.options.join(" · ")}
                        </div>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleMove(index, -1)}
                        disabled={index === 0 || reordering}
                        title="Đưa lên"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-30"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMove(index, 1)}
                        disabled={index === fields.length - 1 || reordering}
                        title="Đưa xuống"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-30"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(field)}
                        title="Sửa trường"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingTarget(field)}
                        title="Xóa trường"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingTarget)}
        onClose={() => setDeletingTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Xác nhận xóa trường"
        message={
          deletingTarget
            ? `Bạn có chắc chắn muốn xóa cột "${deletingTarget.name}"? Dữ liệu đã nhập trong cột này ở tất cả sản phẩm cũng sẽ bị xóa.`
            : ""
        }
        confirmLabel="Xóa trường"
      />
    </>
  );
}
