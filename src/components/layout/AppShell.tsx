"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Package, Store, Users } from "lucide-react";

const NAV_ITEMS = [
  {
    href: "/customers",
    label: "Khách hàng",
    icon: Users,
  },
  {
    href: "/products",
    label: "Sản phẩm",
    icon: Package,
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <Link
              href="/customers"
              className="flex items-center gap-2.5 text-slate-900 hover:opacity-90 transition-opacity"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                <Store className="h-5 w-5" />
              </span>
              <div className="leading-tight">
                <div className="text-sm font-bold tracking-tight sm:text-base">
                  Quản Lý Bán Hàng
                </div>
                <div className="hidden text-[11px] font-medium text-slate-500 sm:block">
                  Shop489 · Quản trị bán hàng
                </div>
              </div>
            </Link>

            <nav className="flex items-center gap-1" aria-label="Điều hướng chính">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-indigo-50 text-indigo-700"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
