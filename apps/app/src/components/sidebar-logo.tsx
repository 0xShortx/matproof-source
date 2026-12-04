import { cn } from '@matproof/ui/cn';
import { Icons } from '@matproof/ui/icons';
import { Link } from '@/i18n/navigation';

export function SidebarLogo({ isCollapsed }: { isCollapsed: boolean }) {
  return (
    <div className={cn('flex items-center transition-all duration-300')}>
      <Link href="/" suppressHydrationWarning className="flex items-center gap-2">
        <Icons.Logo width={18} height={18} className={cn('transition-transform duration-300 shrink-0')} />
        {!isCollapsed && (
          <span className="text-lg font-semibold tracking-tight">
            Matproof
          </span>
        )}
      </Link>
    </div>
  );
}
