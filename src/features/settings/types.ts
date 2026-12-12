export type TeamRole = 'master' | 'admin' | 'atendente' | 'cozinha';

export interface Profile {
  id: string;
  full_name: string;
  phone: string;
  establishment_id: string;
}

export interface Establishment {
  id: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  cnpj?: string;
  logo_url?: string;
  settings: any;
  daily_goal?: number;
  weekly_goal?: number;
  monthly_goal?: number;
  monthly_orders_goal?: number;
  monthly_customers_goal?: number;
  api_key?: string;
  timezone?: string;
  allow_orders_when_closed?: boolean;
  show_schedule_on_menu?: boolean;
}
