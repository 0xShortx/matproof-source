/**
 * Factorial API Types
 */

export interface FactorialEmployee {
  id: number;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  birthday_on?: string;
  role: string;
  gender?: string;
  identifier?: string;
  identifier_type?: string;
  nationality?: string;
  bank_number?: string;
  country?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  address_line_1?: string;
  address_line_2?: string;
  swift_bic?: string;
  company_id: number;
  legal_entity_id?: number;
  manager_id?: number;
  location_id?: number;
  team_id?: number;
  timeoff_manager_id?: number;
  terminated_on?: string;
  termination_reason?: string;
  termination_reason_type?: string;
  created_at: string;
  updated_at: string;
  start_date?: string;
  regular_access_starts_on?: string;
  phone_number?: string;
  social_security_number?: string;
  hired_on?: string;
}

export interface FactorialEmployeesResponse {
  data: FactorialEmployee[];
  meta: {
    current_page: number;
    next_page: number | null;
    prev_page: number | null;
    total_pages: number;
    total_count: number;
  };
}

export interface FactorialCredentials {
  apiKey: string;
}
