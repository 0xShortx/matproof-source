/**
 * Gusto API Types
 */

export interface GustoEmployee {
  uuid: string;
  first_name: string;
  middle_initial?: string;
  last_name: string;
  email: string;
  company_uuid: string;
  manager_uuid?: string;
  department?: string;
  terminated: boolean;
  two_percent_shareholder: boolean;
  onboarded: boolean;
  jobs: Array<{
    uuid: string;
    title?: string;
    rate: string;
    payment_unit: 'Hour' | 'Week' | 'Month' | 'Year' | 'Paycheck';
    current_compensation_uuid: string;
    hire_date: string;
  }>;
  home_address?: {
    street_1?: string;
    street_2?: string;
    city?: string;
    state?: string;
    zip?: string;
    country?: string;
  };
  date_of_birth?: string;
  has_ssn: boolean;
  ssn?: string;
  terminations?: Array<{
    uuid: string;
    effective_date: string;
    run_termination_payroll: boolean;
  }>;
}

export interface GustoEmployeesResponse {
  employees: GustoEmployee[];
}

export interface GustoCompany {
  uuid: string;
  name: string;
  trade_name?: string;
  ein?: string;
  entity_type?: string;
  company_status: 'Approved' | 'Not Approved' | 'Suspended';
  locations: Array<{
    uuid: string;
    street_1: string;
    street_2?: string;
    city: string;
    state: string;
    zip: string;
    country: string;
    active: boolean;
  }>;
}
