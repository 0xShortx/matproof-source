/**
 * Remote.com API Types
 */

export interface RemoteEmployment {
  id: string;
  status: 'active' | 'pending' | 'offboarding' | 'terminated' | 'cancelled';
  type: 'employee' | 'contractor';
  country: {
    code: string;
    name: string;
  };
  full_name: string;
  personal_email: string;
  work_email?: string;
  job_title?: string;
  department?: string;
  provisional_start_date?: string;
  contract_details?: {
    start_date: string;
    end_date?: string;
  };
  manager?: {
    id: string;
    full_name: string;
    email: string;
  };
  created_at: string;
  updated_at: string;
}

export interface RemoteEmploymentsResponse {
  data: RemoteEmployment[];
  pagination: {
    current_page: number;
    total_pages: number;
    total_count: number;
    per_page: number;
  };
}

export interface RemoteCompany {
  id: string;
  name: string;
  status: 'active' | 'pending' | 'suspended';
  country: {
    code: string;
    name: string;
  };
  created_at: string;
  updated_at: string;
}
