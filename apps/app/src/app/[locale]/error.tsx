'use client';

import { Button } from '@matproof/ui/button';
import { useEffect } from 'react';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('app/error.tsx', error);
  }, [error]);

  // mailto: keeps support routing trivial — no /account/support route exists
  // in the app, and the previous internal link was 404ing. Pre-fill subject
  // with the error digest so we can correlate to logs / Sentry if needed.
  const subject = error.digest ? `Matproof support — ref ${error.digest}` : 'Matproof support';
  const mailtoHref = `mailto:support@matproof.com?subject=${encodeURIComponent(subject)}`;

  return (
    <div className="h-[calc(100vh-200px)] w-full">
      <div className="flex h-full flex-col items-center justify-center">
        <div className="mt-8 mb-8 flex flex-col items-center justify-between text-center">
          <h2 className="mb-4 font-medium">Something went wrong</h2>
          <p className="text-sm text-[#878787]">
            An unexpected error has occurred. Please try again
            <br /> or contact support if the issue persists.
          </p>
        </div>

        <div className="flex space-x-4">
          <Button onClick={() => reset()} variant="outline">
            Try again
          </Button>

          <a href={mailtoHref}>
            <Button>Contact us</Button>
          </a>
        </div>
      </div>
    </div>
  );
}
