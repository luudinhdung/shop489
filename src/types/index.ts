export const PRODUCT_FIELD_TYPES = ["text", "number", "date", "select"] as const;
export type ProductFieldType = (typeof PRODUCT_FIELD_TYPES)[number];

export const PRODUCT_FIELD_TYPE_LABELS: Record<ProductFieldType, string> = {
  text: "Chữ (Văn bản)",
  number: "Số",
  date: "Ngày tháng",
  select: "Danh sách chọn",
};

export interface ProductFieldDTO {
  id: string;
  name: string;
  key: string;
  type: ProductFieldType;
  options: string[];
  required: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export type CustomDataMap = Record<string, string | number | null>;

export interface ProductDTO {
  id: string;
  name: string;
  price: number;
  customData: CustomDataMap;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerPurchaseDTO {
  id: string;
  customerId: string;
  productId: string | null;
  productName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  purchasedAt: string;
  note: string;
  createdAt: string;
}

export interface CustomerDTO {
  id: string;
  name: string;
  phone: string;
  address: string;
  purchases: CustomerPurchaseDTO[];
  totalSpent: number;
  totalItems: number;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseInput {
  productId?: string | null;
  productName: string;
  unitPrice: number;
  quantity: number;
  purchasedAt?: string;
  note?: string;
}
