"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Search,
  ShoppingBag,
  Trash2,
  Users,
} from "lucide-react";
import { CustomerFormModal } from "@/components/customers/CustomerFormModal";
import { QuickPurchaseModal } from "@/components/customers/QuickPurchaseModal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ToastBanner, ToastMessage } from "@/components/ui/Toast";
import {
  getCachedCustomers,
  getCachedProducts,
  setCachedCustomers,
  setCachedProducts,
} from "@/lib/client-cache";
import { getErrorMessage } from "@/lib/errors";
import { formatCurrencyVND, formatDateVN } from "@/lib/format";
import {
  deleteCustomer,
  deleteCustomerPurchase,
  filterCustomersLocally,
  listCustomers,
} from "@/lib/repositories/customers";
import { listProducts } from "@/lib/repositories/products";
import { CustomerDTO, ProductDTO } from "@/types";

export function CustomersClient() {
  const [customers, setCustomers] = useState<CustomerDTO[]>([]);
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Instant 0ms local search & filter
  const [searchQuery, setSearchQuery] = useState("");
  const [productFilter, setProductFilter] = useState("");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  // Modals
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerDTO | null>(null);
  const [quickPurchaseTarget, setQuickPurchaseTarget] = useState<CustomerDTO | null>(null);
  const [deletingCustomer, setDeletingCustomer] = useState<CustomerDTO | null>(null);
  const [deletingPurchase, setDeletingPurchase] = useState<{
    customer: CustomerDTO;
    purchaseId: string;
    productName: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Stale-While-Revalidate: show cached data in <1ms, sync directly with Supabase Singapore in background
  useEffect(() => {
    let active = true;

    const cachedC = getCachedCustomers();
    const cachedP = getCachedProducts();
    if (cachedC !== null || cachedP !== null) {
      Promise.resolve().then(() => {
        if (!active) return;
        if (cachedC !== null) setCustomers(cachedC);
        if (cachedP !== null) setProducts(cachedP);
        setLoading(false);
      });
    }

    Promise.all([listCustomers(), listProducts()])
      .then(([freshCustomers, freshProducts]) => {
        if (!active) return;
        setCustomers(freshCustomers);
        setProducts(freshProducts);
        setCachedCustomers(freshCustomers);
        setCachedProducts(freshProducts);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(getErrorMessage(err, "Không thể tải danh sách khách hàng."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const hasActiveFilter = Boolean(searchQuery.trim() || productFilter.trim());

  const filteredCustomers = useMemo(
    () =>
      filterCustomersLocally(customers, {
        q: searchQuery,
        productFilter,
      }),
    [customers, searchQuery, productFilter]
  );

  // Build filter dropdown options combining catalog products + any historical purchased product names
  const productFilterOptions = useMemo(() => {
    const items: { value: string; label: string }[] = [];
    const seenNames = new Set<string>();

    for (const p of products) {
      items.push({ value: p.id, label: p.name });
      seenNames.add(p.name.trim().toLowerCase());
    }

    for (const c of customers) {
      for (const purchase of c.purchases) {
        const key = purchase.productName.trim().toLowerCase();
        if (key && !seenNames.has(key)) {
          seenNames.add(key);
          items.push({
            value: purchase.productName,
            label: `${purchase.productName} (đã xóa khỏi danh mục)`,
          });
        }
      }
    }

    return items;
  }, [products, customers]);

  function toggleExpand(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function handleCustomerSaved(saved: CustomerDTO, isEdit: boolean) {
    setCustomers((prev) => {
      const next = isEdit
        ? prev.map((c) => (c.id === saved.id ? saved : c))
        : [saved, ...prev];
      setCachedCustomers(next);
      return next;
    });
    setToast({
      type: "success",
      text: isEdit ? "Đã cập nhật thông tin khách hàng." : "Đã thêm khách hàng mới.",
    });
  }

  function handleQuickPurchaseAdded(updated: CustomerDTO) {
    setCustomers((prev) => {
      const next = prev.map((c) => (c.id === updated.id ? updated : c));
      setCachedCustomers(next);
      return next;
    });
    setToast({
      type: "success",
      text: `Đã ghi nhận lượt mua mới cho "${updated.name}".`,
    });
  }

  async function confirmDeleteCustomer() {
    if (!deletingCustomer) return;
    const target = deletingCustomer;
    setDeleting(true);
    try {
      await deleteCustomer(target.id);
      setCustomers((prev) => {
        const next = prev.filter((c) => c.id !== target.id);
        setCachedCustomers(next);
        return next;
      });
      setToast({ type: "success", text: `Đã xóa khách hàng "${target.name}".` });
      setDeletingCustomer(null);
    } catch (err) {
      setToast({
        type: "error",
        text: getErrorMessage(err, "Không thể xóa khách hàng."),
      });
    } finally {
      setDeleting(false);
    }
  }

  async function confirmDeletePurchase() {
    if (!deletingPurchase) return;
    const target = deletingPurchase;
    setDeleting(true);
    try {
      const updated = await deleteCustomerPurchase(
        target.customer.id,
        target.purchaseId,
        target.customer
      );
      setCustomers((prev) => {
        const next = prev.map((c) => (c.id === updated.id ? updated : c));
        setCachedCustomers(next);
        return next;
      });
      setToast({
        type: "success",
        text: `Đã xóa lượt mua "${target.productName}".`,
      });
      setDeletingPurchase(null);
    } catch (err) {
      setToast({
        type: "error",
        text: getErrorMessage(err, "Không thể xóa lượt mua."),
      });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Quản lý Khách hàng
            </h1>
            <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              {filteredCustomers.length} khách
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Lưu thông tin khách hàng, chọn sản phẩm đã mua và theo dõi nhiều lần mua hàng.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingCustomer(null);
            setCustomerModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs hover:bg-indigo-700 transition-colors"
        >
          <Plus className="h-4 w-4" />
          <span>Thêm khách hàng</span>
        </button>
      </div>

      {/* Search & Filter (0ms local filtering) */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên khách, SĐT, địa chỉ hoặc sản phẩm mua..."
            className="w-full rounded-xl border border-slate-300 bg-slate-50/50 py-2 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <select
          value={productFilter}
          onChange={(e) => setProductFilter(e.target.value)}
          aria-label="Lọc theo sản phẩm đã mua"
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 sm:w-64"
        >
          <option value="">Tất cả sản phẩm đã mua</option>
          {productFilterOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        {hasActiveFilter ? (
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setProductFilter("");
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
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
              <div key={i} className="flex items-center gap-4 py-4 animate-pulse">
                <div className="h-4 w-36 rounded bg-slate-200" />
                <div className="h-4 w-28 rounded bg-slate-100" />
                <div className="h-4 w-44 rounded bg-slate-100" />
                <div className="ml-auto h-4 w-24 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Users className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              {hasActiveFilter
                ? "Không tìm thấy khách hàng phù hợp"
                : "Chưa có khách hàng nào"}
            </h3>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              {hasActiveFilter
                ? "Thử thay đổi từ khóa tìm kiếm hoặc chọn lại sản phẩm cần lọc."
                : "Thêm khách hàng đầu tiên để bắt đầu quản lý thông tin liên hệ và sản phẩm đã mua."}
            </p>
            {!hasActiveFilter ? (
              <button
                type="button"
                onClick={() => {
                  setEditingCustomer(null);
                  setCustomerModalOpen(true);
                }}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                Thêm khách hàng đầu tiên
              </button>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50/90 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3.5">Tên khách</th>
                  <th className="whitespace-nowrap px-4 py-3.5">SĐT</th>
                  <th className="whitespace-nowrap px-4 py-3.5">Địa chỉ</th>
                  <th className="whitespace-nowrap px-4 py-3.5">Sản phẩm mua</th>
                  <th className="whitespace-nowrap px-4 py-3.5">Giá tiền sản phẩm</th>
                  <th className="whitespace-nowrap px-4 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredCustomers.map((customer) => {
                  const isExpanded = Boolean(expandedIds[customer.id]);
                  const visiblePurchases = isExpanded
                    ? customer.purchases
                    : customer.purchases.slice(0, 2);
                  const hiddenCount = customer.purchases.length - visiblePurchases.length;

                  return (
                    <tr
                      key={customer.id}
                      className="align-top hover:bg-slate-50/70 transition-colors"
                    >
                      {/* Tên khách */}
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900">
                          {customer.name}
                        </div>
                        {customer.purchases.length > 1 ? (
                          <div className="mt-0.5 text-xs text-slate-500">
                            {customer.purchases.length} lượt mua · {customer.totalItems} SP
                          </div>
                        ) : null}
                      </td>

                      {/* SĐT */}
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <div className="inline-flex items-center gap-1.5 font-medium text-slate-700 tabular-nums">
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          {customer.phone}
                        </div>
                      </td>

                      {/* Địa chỉ */}
                      <td className="max-w-[220px] px-4 py-3.5 text-slate-600">
                        {customer.address ? (
                          <div className="flex items-start gap-1.5">
                            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span className="line-clamp-2">{customer.address}</span>
                          </div>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>

                      {/* Sản phẩm mua */}
                      <td className="min-w-[220px] px-4 py-3.5">
                        {customer.purchases.length === 0 ? (
                          <span className="text-slate-400">Chưa có sản phẩm</span>
                        ) : (
                          <div className="space-y-1.5">
                            {visiblePurchases.map((item) => (
                              <div
                                key={item.id}
                                className="flex items-center justify-between gap-2 rounded-lg bg-slate-100/80 px-2.5 py-1.5 text-xs"
                              >
                                <div className="min-w-0">
                                  <span className="font-medium text-slate-800">
                                    {item.productName}
                                  </span>
                                  {item.quantity > 1 ? (
                                    <span className="ml-1.5 rounded bg-indigo-100 px-1.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                                      x{item.quantity}
                                    </span>
                                  ) : null}
                                  <span className="ml-2 text-[11px] text-slate-400">
                                    {formatDateVN(item.purchasedAt)}
                                  </span>
                                </div>
                                {isExpanded ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDeletingPurchase({
                                        customer,
                                        purchaseId: item.id,
                                        productName: item.productName,
                                      })
                                    }
                                    title="Xóa lượt mua này"
                                    className="rounded p-0.5 text-slate-400 hover:bg-rose-100 hover:text-rose-600"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                ) : null}
                              </div>
                            ))}

                            {customer.purchases.length > 2 ? (
                              <button
                                type="button"
                                onClick={() => toggleExpand(customer.id)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                              >
                                {isExpanded ? (
                                  <>
                                    <ChevronUp className="h-3.5 w-3.5" />
                                    Thu gọn
                                  </>
                                ) : (
                                  <>
                                    <ChevronDown className="h-3.5 w-3.5" />
                                    Xem thêm {hiddenCount} lượt mua
                                  </>
                                )}
                              </button>
                            ) : null}
                          </div>
                        )}
                      </td>

                      {/* Giá tiền sản phẩm */}
                      <td className="whitespace-nowrap px-4 py-3.5 tabular-nums">
                        {customer.purchases.length === 0 ? (
                          <span className="text-slate-300">—</span>
                        ) : (
                          <div className="space-y-1.5">
                            {visiblePurchases.map((item) => (
                              <div
                                key={item.id}
                                className="py-1 text-xs text-slate-700"
                              >
                                <span className="font-medium">
                                  {formatCurrencyVND(item.unitPrice)}
                                </span>
                                {item.quantity > 1 ? (
                                  <span className="ml-1 text-slate-400">
                                    ({formatCurrencyVND(item.lineTotal)})
                                  </span>
                                ) : null}
                              </div>
                            ))}
                            {customer.purchases.length > 1 ||
                            customer.purchases[0].quantity > 1 ? (
                              <div className="border-t border-slate-200 pt-1 text-xs font-bold text-emerald-700">
                                Tổng: {formatCurrencyVND(customer.totalSpent)}
                              </div>
                            ) : null}
                          </div>
                        )}
                      </td>

                      {/* Thao tác */}
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setQuickPurchaseTarget(customer)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                            title="Ghi nhận thêm sản phẩm khách mới mua"
                          >
                            <ShoppingBag className="h-3.5 w-3.5" />
                            Mua thêm
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCustomer(customer);
                              setCustomerModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingCustomer(customer)}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modals */}
      {customerModalOpen ? (
        <CustomerFormModal
          key={editingCustomer?.id ?? "new-customer"}
          open={customerModalOpen}
          onClose={() => {
            setCustomerModalOpen(false);
            setEditingCustomer(null);
          }}
          customer={editingCustomer}
          products={products}
          onSaved={handleCustomerSaved}
        />
      ) : null}

      {quickPurchaseTarget ? (
        <QuickPurchaseModal
          key={quickPurchaseTarget.id}
          open={Boolean(quickPurchaseTarget)}
          onClose={() => setQuickPurchaseTarget(null)}
          customer={quickPurchaseTarget}
          products={products}
          onAdded={handleQuickPurchaseAdded}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deletingCustomer)}
        onClose={() => setDeletingCustomer(null)}
        onConfirm={confirmDeleteCustomer}
        loading={deleting}
        title="Xác nhận xóa khách hàng"
        message={
          deletingCustomer
            ? `Bạn có chắc chắn muốn xóa khách hàng "${deletingCustomer.name}" và toàn bộ lịch sử mua hàng của khách này?`
            : ""
        }
        confirmLabel="Xóa khách hàng"
      />

      <ConfirmDialog
        open={Boolean(deletingPurchase)}
        onClose={() => setDeletingPurchase(null)}
        onConfirm={confirmDeletePurchase}
        loading={deleting}
        title="Xác nhận xóa lượt mua"
        message={
          deletingPurchase
            ? `Bạn có chắc chắn muốn xóa lượt mua "${deletingPurchase.productName}"?`
            : ""
        }
        confirmLabel="Xóa lượt mua"
      />

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
