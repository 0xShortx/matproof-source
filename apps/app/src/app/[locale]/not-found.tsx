import { Link } from '@/i18n/navigation';
import { FileQuestion, Home } from 'lucide-react';
import { NotFoundBackButton } from './not-found-back-button';

export default async function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-gradient-to-b from-muted/30 via-background to-muted/20 px-4">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-primary/5 flex items-center justify-center">
          <FileQuestion className="w-8 h-8 text-primary" />
        </div>

        <div className="space-y-2">
          <h1 className="text-4xl font-bold tracking-tight">404</h1>
          <p className="text-lg text-muted-foreground">
            This page could not be found.
          </p>
          <p className="text-sm text-muted-foreground/70">
            The page you are looking for may have been moved, deleted, or never
            existed.
          </p>
        </div>

        <div className="flex items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Home className="w-4 h-4" />
            Go to Dashboard
          </Link>
          <NotFoundBackButton />
        </div>

        <p className="text-xs text-muted-foreground/50 pt-4">
          If you believe this is an error, contact{' '}
          <a
            href="mailto:malte@matproof.com"
            className="text-primary hover:underline"
          >
            malte@matproof.com
          </a>
        </p>
      </div>
    </div>
  );
}
