export interface ShopSettingsRow {
  id: number;
  shop_name: string;
  shop_tagline: string;
  whatsapp_number: string;
  upi_id: string;
}

export interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
}

export interface ProductRow {
  id: string;
  category_id: string;
  category_name?: string;
  category_slug?: string;
  title: string;
  slug: string;
  description: string;
  price_paise: number;
  compare_at_paise: number | null;
  image_key: string | null;
  in_stock: number;
  created_at: string;
}

export interface ProductImageRow {
  id: string;
  product_id: string;
  image_key: string;
  sort_order: number;
}

export interface ProductReviewRow {
  id: string;
  product_id: string;
  reviewer_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

export interface OrderItem {
  id: string;
  title: string;
  qty: number;
  pricePaise: number;
}

export interface OrderRow {
  id: string;
  order_code: string;
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  items_json: string;
  total_paise: number;
  status: string;
  created_at: string;
}

