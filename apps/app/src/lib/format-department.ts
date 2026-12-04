const DEPARTMENT_LABELS: Record<string, string> = {
  none: 'None',
  admin: 'Admin',
  gov: 'Governance',
  hr: 'HR',
  it: 'IT',
  itsm: 'ITSM',
  qms: 'QMS',
};

/** Display label for a `Departments` enum value (it -> IT, hr -> HR, ...). */
export function formatDepartment(value: string | null | undefined): string {
  if (!value) return '';
  return DEPARTMENT_LABELS[value] ?? value.charAt(0).toUpperCase() + value.slice(1);
}
