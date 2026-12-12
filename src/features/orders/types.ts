/** Pedido como a tela de pedidos carrega (orders + order_items + produto). */
export interface Order {
  id: string;
  order_number: string;
  customer_name?: string;
  customer_phone?: string;
  status: string;
  payment_status: string;
  order_type: string;
  delivery_type?: string;
  total_amount: number;
  subtotal: number;
  discount_amount?: number;
  tax_amount?: number;
  delivery_fee?: number;
  notes?: string;
  table_number?: string;
  payment_method?: string;
  payment_method_2?: string;
  payment_amount_1?: number;
  payment_amount_2?: number;
  created_at: string;
  channel?: string;
  origin?: string;
  source_domain?: string;
  rejection_reason?: string;
  accepted_and_printed_at?: string;
  delivery_boy_id?: string;
  queued_until_next_open?: boolean;
  release_at?: string;
  meta?: any;
  is_credit_sale?: boolean;
  credit_due_date?: string;
  credit_received_at?: string;
  credit_interest_amount?: number;
  credit_total_with_interest?: number;
  order_items?: {
    id: string;
    quantity: number;
    unit_price: number;
    total_price: number;
    notes?: string;
    customizations?: any;
    products: {
      name: string;
      categories?: {
        name: string;
      }
    };
  }[];
}
