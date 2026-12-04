import { redirect } from 'next/navigation';

export default function AdminPage() {
  // Redirect to customers by default
  redirect('/admin/customers');
}

