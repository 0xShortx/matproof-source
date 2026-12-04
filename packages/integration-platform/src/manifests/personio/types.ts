/**
 * Personio API Types
 */

export interface PersonioEmployee {
  type: 'Employee';
  attributes: {
    id: { label: string; value: number };
    first_name: { label: string; value: string };
    last_name: { label: string; value: string };
    email: { label: string; value: string };
    gender: { label: string; value: string };
    status: { label: string; value: 'active' | 'inactive' | 'onboarding' | 'leave' };
    position: { label: string; value: string };
    department: { label: string; value: { attributes: { name: string } } };
    office: { label: string; value: { attributes: { name: string } } };
    hire_date: { label: string; value: string };
    termination_date: { label: string; value: string | null };
    supervisor: { label: string; value: { attributes: { id: { value: number }; first_name: { value: string }; last_name: { value: string } } } | null };
  };
}

export interface PersonioEmployeesResponse {
  success: boolean;
  data: PersonioEmployee[];
  metadata: {
    total_elements: number;
    current_page: number;
    total_pages: number;
  };
}

export interface PersonioAuthResponse {
  success: boolean;
  data: {
    token: string;
  };
}

export interface PersonioCredentials {
  clientId: string;
  clientSecret: string;
}
