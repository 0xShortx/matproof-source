/**
 * HiBob API Types
 */

export interface HiBobEmployee {
  id: string;
  firstName: string;
  surname: string;
  email: string;
  displayName: string;
  personal: {
    shortBirthDate?: string;
    pronouns?: string;
  };
  work: {
    title?: string;
    department?: string;
    site?: string;
    siteId?: number;
    startDate?: string;
    reportsTo?: {
      id: string;
      firstName: string;
      surname: string;
      email: string;
    };
    employeeIdInCompany?: string;
    durationOfEmployment?: {
      periodISO?: string;
      sortFactor?: number;
      humanize?: string;
    };
  };
  humanReadable: {
    work?: {
      title?: string;
      department?: string;
      site?: string;
      reportsTo?: string;
    };
  };
  internal: {
    status: 'Active' | 'Inactive';
    terminationDate?: string;
    lifecycleStatus?: string;
  };
  avatarUrl?: string;
}

export interface HiBobEmployeesResponse {
  employees: HiBobEmployee[];
}

export interface HiBobCredentials {
  serviceUserId: string;
  serviceUserToken: string;
}
