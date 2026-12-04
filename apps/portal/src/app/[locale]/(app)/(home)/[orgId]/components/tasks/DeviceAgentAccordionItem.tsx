'use client';

import {
  MAC_APPLE_SILICON_FILENAME,
  MAC_INTEL_FILENAME,
  WINDOWS_FILENAME,
} from '@/app/api/download-agent/constants';
import { env } from '@/env.mjs';
import { detectOSFromUserAgent, SupportedOS } from '@/utils/os';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@matproof/ui/accordion';
import { Button } from '@matproof/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@matproof/ui/card';
import { cn } from '@matproof/ui/cn';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@matproof/ui/select';
import type { Member } from '@db';
import { CheckCircle2, Circle, Copy, Download, Loader2, RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { FleetPolicyItem } from './FleetPolicyItem';
import type { FleetPolicy, Host } from '../../types';

// DEV MODE: Check if we're in dev bypass mode
const isDevBypass = () => process.env.NEXT_PUBLIC_SKIP_AUTH === 'true';

interface DeviceAgentAccordionItemProps {
  member: Member;
  host: Host | null;
  isLoading: boolean;
  fleetPolicies?: FleetPolicy[];
  fetchFleetPolicies: () => void;
}

export function DeviceAgentAccordionItem({
  member,
  host,
  isLoading,
  fleetPolicies = [],
  fetchFleetPolicies,
}: DeviceAgentAccordionItemProps) {
  const t = useTranslations('tasks');
  const [isDownloading, setIsDownloading] = useState(false);
  const [detectedOS, setDetectedOS] = useState<SupportedOS | null>(null);

  const isMacOS = useMemo(
    () => detectedOS === 'macos' || detectedOS === 'macos-intel',
    [detectedOS],
  );

  const hasInstalledAgent = host !== null;
  const failedPoliciesCount = useMemo(() => fleetPolicies.filter((policy) => policy.response !== 'pass').length, [fleetPolicies]);

  const isCompleted = hasInstalledAgent && failedPoliciesCount === 0;

  const handleDownload = async () => {
    if (!detectedOS) {
      toast.error(t('cannotDetectOS'));
      return;
    }

    setIsDownloading(true);

    try {
      // First, we need to get a download token/session from the API
      const tokenResponse = await fetch('/api/download-agent/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgId: member.organizationId,
          employeeId: member.id,
          os: detectedOS,
        }),
      });

      if (!tokenResponse.ok) {
        const errorText = await tokenResponse.text();
        throw new Error(errorText || 'Failed to prepare download.');
      }

      const { token } = await tokenResponse.json();

      // Now trigger the actual download using the browser's native download mechanism
      // This will show in the browser's download UI immediately
      const downloadUrl = `/api/download-agent?token=${encodeURIComponent(token)}`;

      // Method 1: Using a temporary link (most reliable)
      const a = document.createElement('a');
      a.href = downloadUrl;

      // Set filename based on OS and architecture
      if (isMacOS) {
        a.download = detectedOS === 'macos' ? MAC_APPLE_SILICON_FILENAME : MAC_INTEL_FILENAME;
      } else {
        a.download = WINDOWS_FILENAME;
      }

      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      toast.success(t('downloadStarted'));
    } catch (error) {
      console.error(error);
      toast.error(error instanceof Error ? error.message : 'Failed to download agent.');
    } finally {
      // Reset after a short delay to allow download to start
      setTimeout(() => {
        setIsDownloading(false);
      }, 1000);
    }
  };

  const getButtonContent = () => {
    if (isDownloading) {
      return (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          {t('downloading')}
        </>
      );
    } else {
      return (
        <>
          <Download className="h-4 w-4" />
          {t('downloadButton')}
        </>
      );
    }
  };

  const handleRefresh = () => {
    fetchFleetPolicies();
  };

  // The agent does its own OAuth-style browser callback handshake
  // (open browser → /auth?device_auth=true&callback_port=PORT&state=STATE
  // → portal mints + 302s code to localhost:PORT). The API's /auth-code
  // endpoint requires callback_port bound to a live localhost listener,
  // so a manual "Generate code / copy / paste" UI on the dashboard
  // can't actually pair anything. Removed.

  // DEV MODE: Simulate device installation
  const handleDevComplete = async () => {
    try {
      toast.info('DEV MODE: Simulating device installation...');
      
      // Call API to create a fake device check-in
      const response = await fetch('/api/dev-simulate-device', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memberId: member.id,
          orgId: member.organizationId,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to simulate device');
      }

      toast.success('DEV MODE: Device marked as installed!');
      
      // Refresh to show the device
      fetchFleetPolicies();
    } catch (error) {
      console.error(error);
      toast.error('DEV MODE: Failed to simulate device');
    }
  };

  useEffect(() => {
    const detectOS = async () => {
      const os = await detectOSFromUserAgent();
      setDetectedOS(os);
    };
    detectOS();
  }, []);

  return (
    <AccordionItem value="device-agent" className="border rounded-xs">
      <AccordionTrigger className="px-4 hover:no-underline [&[data-state=open]]:pb-2">
        <div className="flex items-center gap-3">
          {isCompleted ? (
            <CheckCircle2 className="text-green-600 dark:text-green-400 h-5 w-5" />
          ) : (
            <Circle className="text-muted-foreground h-5 w-5" />
          )}
          <span className={cn('text-base', isCompleted && 'text-muted-foreground line-through')}>
            {t('downloadAgent')}
          </span>
          {hasInstalledAgent && failedPoliciesCount > 0 && (
            <span className="text-amber-600 dark:text-amber-400 text-xs ml-auto">
              {t('policiesFailing', { count: failedPoliciesCount })}
            </span>
          )}
        </div>
      </AccordionTrigger>
      <AccordionContent className="px-4 pb-4">
        <div className="space-y-4">
          <p className="text-sm">
            {t('agentDescription')}
          </p>

          {!hasInstalledAgent ? (
            <div className="space-y-4">
              <ol className="list-decimal space-y-4 pl-5 text-sm">
                <li>
                  <strong>{t('step1Title')}</strong>
                  <p className="mt-1">
                    {t('step1Description')}
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    {isMacOS && !hasInstalledAgent && (
                      <Select
                        value={detectedOS || 'macos'}
                        onValueChange={(value: 'macos' | 'macos-intel') => setDetectedOS(value)}
                      >
                        <SelectTrigger className="w-[136px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="macos">{t('appleSilicon')}</SelectItem>
                          <SelectItem value="macos-intel">{t('intel')}</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                    <Button
                      size="sm"
                      variant="default"
                      onClick={handleDownload}
                      disabled={isDownloading || hasInstalledAgent}
                      className="gap-2"
                    >
                      {getButtonContent()}
                    </Button>
                    
                    {/* DEV MODE: Quick complete button */}
                    {isDevBypass() && !hasInstalledAgent && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleDevComplete}
                        disabled={isDownloading}
                        className="gap-2 border-dashed border-amber-500 text-amber-600 hover:bg-amber-50"
                      >
                        Dev: Mark Complete
                      </Button>
                    )}
                  </div>
                </li>
                <li>
                  <strong>{t('step2Title')}</strong>
                  <p className="mt-1">
                    {isMacOS
                      ? t('step2DescMac')
                      : t('step2DescWindows')}
                  </p>
                </li>
                {isMacOS ? (
                  <li>
                    <strong>{t('step3TitleMac')}</strong>
                    <p className="mt-1">
                      {t('step3DescMac')}
                    </p>
                  </li>
                ) : (
                  <li>
                    <strong>{t('step3TitleWindows')}</strong>
                    <div className="space-y-2">
                      <p>
                        {t('step3Desc1Windows')}
                      </p>
                      <p>
                        {t('step3Desc2Windows')}
                      </p>
                      <p>
                        {t('step3Desc3Windows')}
                      </p>
                    </div>
                  </li>
                )}
                <li>
                  <strong>Pair the agent with this account</strong>
                  <p className="mt-1 text-muted-foreground">
                    Launch the Matproof Device Agent from your Applications
                    folder. It opens a tray icon — click it and choose
                    &ldquo;Sign in&rdquo;. Your browser will open this portal
                    and pair automatically once you log in.
                  </p>
                </li>
              </ol>
            </div>
          ) : (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-lg">{host.computer_name}</CardTitle>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={handleRefresh}
                    disabled={isLoading}
                    title={t('refreshDevice')}
                  >
                    <RefreshCw className={cn('h-4 w-4', isLoading && 'animate-spin')} />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {fleetPolicies.length > 0 ? (
                  <>
                    {fleetPolicies.map((policy) => (
                      <FleetPolicyItem key={policy.id} policy={policy} onRefresh={handleRefresh} />
                    ))}
                  </>
                ) : (
                  <p className="text-muted-foreground text-sm">
                    {t('noPoliciesConfigured')}
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        <div className="mt-4 space-y-2">
          <Accordion type="single" collapsible>
            {/* System Requirements */}
            <AccordionItem value="system-requirements" className="border rounded-xs mt-4">
              <AccordionTrigger className="px-4 hover:no-underline">
                <span className="text-base">{t('systemRequirements')}</span>
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-4">
                <div className="text-muted-foreground space-y-2 text-sm">
                  <p>
                    <strong>{t('osLabel')}</strong> {t('osValue')}
                  </p>
                  <p>
                    <strong>{t('memoryLabel')}</strong> {t('memoryValue')}
                  </p>
                  <p>
                    <strong>{t('storageLabel')}</strong> {t('storageValue')}
                  </p>
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>

          <Accordion type="single" collapsible>
            {/* About Matproof Device Monitor */}
            <AccordionItem value="about" className="border rounded-xs">
              <AccordionTrigger className="px-4 hover:no-underline">
                <span className="text-base">{t('aboutDeviceMonitor')}</span>
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-4">
                <div className="text-muted-foreground space-y-2 text-sm">
                  <p>
                    {t('aboutDesc1')}
                  </p>
                  <p>
                    {t('aboutDesc2')}
                  </p>
                  <p>
                    <strong>{t('securityPoweredBy')}</strong> {t('aboutDesc3')}
                  </p>
                  <p className="text-xs">{t('contactIT')}</p>
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}
