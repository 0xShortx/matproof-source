import { Spinner } from '@matproof/ui';

export default function Loading() {
  return (
    <div className="flex items-center justify-center py-12">
      <Spinner size={32} />
    </div>
  );
}
