import { LogoSpinner } from '../logo-spinner';

type Props = {
  firstName: string;
};

export function ChatEmpty({ firstName }: Props) {
  return (
    <div className="todesktop:mt-24 mt-[200px] flex w-full flex-col items-center justify-center text-center md:mt-24">
      <LogoSpinner />
      <span className="mt-6 text-xl font-medium">
        Hi {firstName}, how can I help <br />
        you today?
      </span>
      <p className="mt-3 max-w-sm text-xs text-muted-foreground">
        I answer compliance questions grounded in regulation text (DORA, NIS2,
        GDPR, ISO 27001, EU AI Act…) and can look up your live policies, risks,
        and compliance status. I read your data fresh each time — I only
        remember this conversation.
      </p>
    </div>
  );
}
