import { Button } from '@matproof/ui/button';
import { Card, CardContent } from '@matproof/ui/card';
import { Apple, Download, Monitor, ShieldCheck } from 'lucide-react';

const AGENT_VERSION = '0.0.7';
const INSTALLER_BASE = 'https://agents.matproof.com/installers';

const DOWNLOADS = [
  {
    label: 'macOS (Apple Silicon)',
    href: `${INSTALLER_BASE}/Matproof-Device-Agent-${AGENT_VERSION}-arm64.dmg`,
    icon: Apple,
  },
  {
    label: 'macOS (Intel)',
    href: `${INSTALLER_BASE}/Matproof-Device-Agent-${AGENT_VERSION}-x64.dmg`,
    icon: Apple,
  },
  {
    label: 'Windows',
    href: `${INSTALLER_BASE}/Matproof-Device-Agent-${AGENT_VERSION}-setup.exe`,
    icon: Monitor,
  },
];

/**
 * Empty state shown on the Devices tab when the org has zero
 * Device rows in the DB (no employee has installed the agent yet).
 * Gives admins a clear download CTA + explains the pairing flow so
 * they can roll the agent out to their team.
 */
export function DeviceAgentEmptyState() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-6 py-12 text-center">
        <div className="rounded-full bg-primary/10 p-4">
          <ShieldCheck size={32} className="text-primary" />
        </div>
        <div className="space-y-2 max-w-xl">
          <h2 className="text-2xl font-semibold">No devices yet</h2>
          <p className="text-muted-foreground">
            Install the Matproof Device Agent to automatically collect
            endpoint compliance evidence — disk encryption, antivirus,
            firewall, OS patch level, MDM enrolment, idle-lock, and
            installed-software CVE scans — for every employee's machine.
            One install, one click to pair, then evidence flows hourly.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          {DOWNLOADS.map(({ label, href, icon: Icon }) => (
            <Button asChild variant="outline" key={href}>
              <a href={href}>
                <Icon size={16} className="mr-2" />
                {label}
              </a>
            </Button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 text-left text-sm sm:grid-cols-3 max-w-3xl pt-4">
          <div>
            <div className="font-medium mb-1">1. Download &amp; install</div>
            <p className="text-muted-foreground">
              Pick the right installer above. The DMG/MSI is signed and
              notarized by Matproof — Gatekeeper / SmartScreen will let
              it open without warnings.
            </p>
          </div>
          <div>
            <div className="font-medium mb-1">2. Pair with this org</div>
            <p className="text-muted-foreground">
              On first launch the agent opens a browser tab asking the
              employee to sign in via{' '}
              <span className="font-mono">portal.matproof.com</span>.
              30-second flow. They'll appear in this list right after.
            </p>
          </div>
          <div>
            <div className="font-medium mb-1">3. Hourly check-ins</div>
            <p className="text-muted-foreground">
              The agent runs in the system tray, reports compliance
              checks every hour, and updates installed-software
              inventory every 6 hours. CVE scans against NVD happen
              server-side automatically.
            </p>
          </div>
        </div>

        <p className="text-xs text-muted-foreground pt-2">
          Already installed but not seeing a device here? First check-in
          can take up to an hour after pairing. After that, refresh.
        </p>
      </CardContent>
    </Card>
  );
}
