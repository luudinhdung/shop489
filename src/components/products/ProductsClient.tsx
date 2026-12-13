"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from "lucide-react";
import { FieldManagerModal } from "@/components/products/FieldManagerModal";
import { ProductFormModal } from "@/components/products/ProductFormModal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ToastBanner, ToastMessage } from "@/components/ui/Toast";
import {
  getCachedFields,
  getCachedProducts,
  setCachedFields,
  setCachedProducts,
} from "@/lib/client-cache";
import { getErrorMessage } from "@/lib/errors";
import { formatCurrencyVND, formatDateVN, formatNumberVN } from "@/lib/format";
import { listProductFields } from "@/lib/repositories/productFields";
import {
  deleteProduct,
  filterProductsLocally,
  listProducts,
} from "@/lib/repositories/products";
import { ProductDTO, ProductFieldDTO } from "@/types";

function renderCustomCell(field: ProductFieldDTO, value: string | number | null | undefined) {
  if (value === null || value === undefined || value === "") {
    return <span className="text-slate-300">—</span>;
  }

  if (field.type === "select") {
    return (
      <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 ring-1 ring-inset ring-indigo-600/15">
        {String(value)}
      </span>
    );
  }

  if (field.type === "date") {
    return <span className="tabular-nums text-slate-700">{formatDateVN(String(value))}</span>;
  }

  if (field.type === "number") {
    return <span className="tabular-nums text-slate-700">{formatNumberVN(value)}</span>;
  }

  return <span className="text-slate-700">{String(value)}</span>;
}

export function ProductsClient() {
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [fields, setFields] = useState<ProductFieldDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Instant 0ms local search & filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectFilters, setSelectFilters] = useState<Record<string, string>>({});

  // Modals
  const [fieldManagerOpen, setFieldManagerOpen] = useState(false);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductDTO | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<ProductDTO | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Stale-While-Revalidate: show cached data in <1ms, sync directly with Supabase Singapore in background
  useEffect(() => {
    let active = true;

    const cachedP = getCachedProducts();
    const cachedF = getCachedFields();
    if (cachedP !== null || cachedF !== null) {
      Promise.resolve().then(() => {
        if (!active) return;
        if (cachedP !== null) setProducts(cachedP);
        if (cachedF !== null) setFields(cachedF);
        setLoading(false);
      });
    }

    Promise.all([listProducts(), listProductFields()])
      .then(([freshProducts, freshFields]) => {
        if (!active) return;
        setProducts(freshProducts);
        setFields(freshFields);
        setCachedProducts(freshProducts);
        setCachedFields(freshFields);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(getErrorMessage(err, "Không thể tải danh sách sản phẩm."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const selectFields = useMemo(
    () => fields.filter((f) => f.type === "select" && f.options.length > 0),
    [fields]
  );

  const hasActiveFilter = useMemo(() => {
    if (searchQuery.trim()) return true;
    return Object.values(selectFilters).some((v) => v.trim() !== "");
  }, [searchQuery, selectFilters]);

  const filteredProducts = useMemo(
    () =>
      filterProductsLocally(products, {
        q: searchQuery,
        fieldFilters: selectFilters,
      }),
    [products, searchQuery, selectFilters]
  );

  function handleFieldsChanged(
    nextFields: ProductFieldDTO[],
    message: string,
    deletedFieldKey?: string
  ) {
    setFields(nextFields);
    setCachedFields(nextFields);
    setToast({ type: "success", text: message });

    const validKeys = new Set(nextFields.map((f) => f.key));
    setSelectFilters((prev) => {
      const cleaned: Record<string, string> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (validKeys.has(k)) cleaned[k] = v;
      }
      return cleaned;
    });

    if (deletedFieldKey) {
      setProducts((prev) => {
        const nextProducts = prev.map((p) => {
          if (!(deletedFieldKey in p.customData)) return p;
          const nextCustom = { ...p.customData };
          delete nextCustom[deletedFieldKey];
          return { ...p, customData: nextCustom };
        });
        setCachedProducts(nextProducts);
        return nextProducts;
      });
    }
  }

  function handleProductSaved(saved: ProductDTO, isEdit: boolean) {
    setProducts((prev) => {
      const next = isEdit
        ? prev.map((item) => (item.id === saved.id ? saved : item))
        : [saved, ...prev];
      setCachedProducts(next);
      return next;
    });
    setToast({
      type: "success",
      text: isEdit ? "Đã cập nhật sản phẩm." : "Đã thêm sản phẩm mới.",
    });
  }

  async function confirmDeleteProduct() {
    if (!deletingProduct) return;
    const target = deletingProduct;
    setDeleting(true);
    try {
      await deleteProduct(target.id);
      setProducts((prev) => {
        const next = prev.filter((item) => item.id !== target.id);
        setCachedProducts(next);
        return next;
      });
      setToast({ type: "success", text: `Đã xóa "${target.name}".` });
      setDeletingProduct(null);
    } catch (err) {
      setToast({
        type: "error",
        text: getErrorMessage(err, "Không thể xóa sản phẩm."),
      });
    } finally {
      setDeleting(false);
    }
  }

  function clearFilters() {
    setSearchQuery("");
    setSelectFilters({});
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Quản lý Sản phẩm
            </h1>
            <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              {filteredProducts.length} sản phẩm
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Quản lý danh mục sản phẩm và tự thêm các cột thông tin ngay trên trang web.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setFieldManagerOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-xs hover:bg-slate-50 transition-colors"
          >
            <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
            <span>Quản lý trường</span>
            {fields.length > 0 ? (
              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                +{fields.length}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingProduct(null);
              setProductModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs hover:bg-indigo-700 transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>Thêm sản phẩm</span>
          </button>
        </div>
      </div>

      {/* Onboarding tip when no custom fields exist yet */}
      {!loading && fields.length === 0 ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-indigo-200/80 bg-indigo-50/70 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-sm text-indigo-900">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
            <span>
              Bạn có thể bấm <strong>Quản lý trường</strong> để tự tạo thêm cột cho sản phẩm
              (ví dụ: Màu sắc, Size, Tồn kho, Ngày nhập, Trạng thái...).
            </span>
          </div>
          <button
            type="button"
            onClick={() => setFieldManagerOpen(true)}
            className="shrink-0 self-start rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 sm:self-auto"
          >
            + Thêm trường ngay
          </button>
        </div>
      ) : null}

      {/* Search & Filters (0ms local filtering) */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên sản phẩm hoặc nội dung trường tùy chỉnh..."
            className="w-full rounded-xl border border-slate-300 bg-slate-50/50 py-2 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        {selectFields.map((field) => (
          <select
            key={field.id}
            value={selectFilters[field.key] ?? ""}
            onChange={(e) =>
              setSelectFilters((prev) => ({
                ...prev,
                [field.key]: e.target.value,
              }))
            }
            aria-label={`Lọc theo ${field.name}`}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">Tất cả {field.name}</option>
            {field.options.map((opt) => (
              <option key={opt} value={opt}>
                {field.name}: {opt}
              </option>
            ))}
          </select>
        ))}

        {hasActiveFilter ? (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Xóa bộ lọc
          </button>
        ) : null}
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="divide-y divide-slate-100 p-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-4 py-3.5 animate-pulse">
                <div className="h-4 w-44 rounded bg-slate-200" />
                <div className="h-4 w-24 rounded bg-slate-100" />
                <div className="ml-auto h-4 w-20 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Package className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              {hasActiveFilter
                ? "Không tìm thấy sản phẩm phù hợp"
                : "Chưa có sản phẩm nào"}
            </h3>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              {hasActiveFilter
                ? "Thử đổi từ khóa tìm kiếm hoặc bỏ bớt bộ lọc hiện tại."
                : "Bắt đầu bằng cách thêm sản phẩm đầu tiên, sau đó bạn có thể chọn sản phẩm này khi tạo khách hàng."}
            </p>
            {!hasActiveFilter ? (
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setProductModalOpen(true);
                }}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                Thêm sản phẩm đầu tiên
              </button>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50/90 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3.5">Tên sản phẩm</th>
                  <th className="whitespace-nowrap px-4 py-3.5">Giá bán</th>
                  {fields.map((field) => (
                    <th key={field.id} className="whitespace-nowrap px-4 py-3.5">
                      <span>{field.name}</span>
                      {field.required ? (
                        <span className="ml-0.5 text-rose-500">*</span>
                      ) : null}
                    </th>
                  ))}
                  <th className="whitespace-nowrap px-3 py-3.5">
                    <button
                      type="button"
                      onClick={() => setFieldManagerOpen(true)}
                      className="inline-flex items-center gap-1 rounded-md border border-dashed border-indigo-300 bg-indigo-50/60 px-2 py-1 text-[11px] font-semibold normal-case text-indigo-700 hover:bg-indigo-100"
                      title="Thêm hoặc chỉnh sửa cột tùy chỉnh"
                    >
                      <Plus className="h-3 w-3" />
                      Thêm cột
                    </button>
                  </th>
                  <th className="whitespace-nowrap px-4 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredProducts.map((product) => (
                  <tr
                    key={product.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="whitespace-nowrap px-4 py-3.5 font-medium text-slate-900">
                      {product.name}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-emerald-700 tabular-nums">
                      {formatCurrencyVND(product.price)}
                    </td>
                    {fields.map((field) => (
                      <td key={field.id} className="whitespace-nowrap px-4 py-3.5">
                        {renderCustomCell(field, product.customData[field.key])}
                      </td>
                    ))}
                    <td className="px-3 py-3.5" />
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProduct(product);
                            setProductModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingProduct(product)}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modals (FieldManagerModal placed after ProductFormModal so it stacks on top) */}
      {productModalOpen ? (
        <ProductFormModal
          key={editingProduct?.id ?? "new-product"}
          open={productModalOpen}
          onClose={() => {
            setProductModalOpen(false);
            setEditingProduct(null);
          }}
          product={editingProduct}
          fields={fields}
          onSaved={handleProductSaved}
          onOpenFieldManager={() => setFieldManagerOpen(true)}
        />
      ) : null}

      <FieldManagerModal
        open={fieldManagerOpen}
        onClose={() => setFieldManagerOpen(false)}
        fields={fields}
        onFieldsChanged={handleFieldsChanged}
      />

      <ConfirmDialog
        open={Boolean(deletingProduct)}
        onClose={() => setDeletingProduct(null)}
        onConfirm={confirmDeleteProduct}
        loading={deleting}
        title="Xác nhận xóa sản phẩm"
        message={
          deletingProduct
            ? `Bạn có chắc chắn muốn xóa sản phẩm "${deletingProduct.name}"? Lịch sử mua hàng trước đây của khách hàng vẫn sẽ được giữ nguyên.`
            : ""
        }
        confirmLabel="Xóa sản phẩm"
      />

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
