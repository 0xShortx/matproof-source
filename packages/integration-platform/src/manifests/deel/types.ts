/**
 * Deel API Types
 */

export interface DeelPerson {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  job_title?: string;
  department?: string;
  country: string;
  state?: string;
  city?: string;
  hire_date: string;
  termination_date?: string;
  status: 'active' | 'inactive' | 'pending' | 'terminated';
  worker_type: 'employee' | 'contractor' | 'eor';
  manager?: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
  };
  created_at: string;
  updated_at: string;
}

export interface DeelPeopleResponse {
  data: DeelPerson[];
  page: {
    number: number;
    size: number;
    total_count: number;
    total_pages: number;
  };
}

export interface DeelContract {
  id: string;
  title: string;
  status: 'active' | 'pending' | 'terminated' | 'cancelled';
  type: 'employee' | 'contractor' | 'eor';
  start_date: string;
  end_date?: string;
  person: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
  };
  country: string;
  created_at: string;
  updated_at: string;
}
