/**
 * BambooHR API Types
 */

export interface BambooHREmployee {
  id: string;
  displayName: string;
  firstName: string;
  lastName: string;
  preferredName?: string;
  jobTitle?: string;
  workEmail?: string;
  department?: string;
  division?: string;
  location?: string;
  workPhone?: string;
  mobilePhone?: string;
  photoUrl?: string;
  status: 'Active' | 'Inactive';
  hireDate?: string;
  terminationDate?: string;
  supervisorId?: string;
  supervisorEId?: string;
}

export interface BambooHREmployeeDirectory {
  fields: Array<{ id: string; type: string; name: string }>;
  employees: BambooHREmployee[];
}

export interface BambooHRCredentials {
  subdomain: string;
  apiKey: string;
}
