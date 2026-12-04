'use client';

import { Button } from '@matproof/ui/button';
import { cn } from '@/lib/utils';
import { Loader2, Maximize2, Minimize2, MonitorPlay, MonitorSmartphone, RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';

interface BrowserLiveViewProps {
  title: string;
  subtitle: string;
  liveViewUrl: string;
  variant: 'auth' | 'execution';
  isChecking?: boolean;
  onSave?: () => void;
  onCancel: () => void;
}

export function BrowserLiveView({
  title,
  subtitle,
  liveViewUrl,
  variant,
  isChecking,
  onSave,
  onCancel,
}: BrowserLiveViewProps) {
  const t = useTranslations('evidence');
  const tc = useTranslations('common');
  const Icon = variant === 'auth' ? MonitorSmartphone : MonitorPlay;
  const iconClass = variant === 'execution' ? 'text-primary animate-pulse' : 'text-primary';
  const bgClass = variant === 'execution' ? 'bg-primary/10' : 'bg-muted';

  const containerRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // The browser we drive runs at BROWSER_WIDTH x BROWSER_HEIGHT (1440x900,
  // see src/lib/operator/session.ts). A fixed 500px frame showed a keyhole
  // of that screen, so the user had to scroll inside the iframe to reach
  // the remote page. Track the real fullscreen state instead of a local
  // flag, because the user can leave fullscreen with Escape.
  useEffect(() => {
    const handleChange = () => setIsFullscreen(document.fullscreenElement === containerRef.current);
    document.addEventListener('fullscreenchange', handleChange);
    return () => document.removeEventListener('fullscreenchange', handleChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    const node = containerRef.current;
    if (!node) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      return;
    }
    void node.requestFullscreen?.();
  }, []);

  return (
    <div
      ref={containerRef}
      className={cn(
        'rounded-lg border border-border bg-card overflow-hidden',
        isFullscreen && 'flex h-full w-full flex-col rounded-none border-0',
      )}
    >
      <div className="px-5 py-4 border-b border-border">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className={`p-1.5 rounded-md ${bgClass}`}>
              <Icon className={`h-4 w-4 ${iconClass}`} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">{title}</h3>
              <p className="text-xs text-muted-foreground">{subtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {variant === 'execution' && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin" />
                {t('executing')}
              </div>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? t('exitFullscreen') : t('enterFullscreen')}
              title={isFullscreen ? t('exitFullscreen') : t('enterFullscreen')}
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </Button>
            {variant === 'auth' && onSave && (
              <Button variant="outline" size="sm" onClick={onSave} disabled={isChecking}>
                {isChecking ? (
                  <>
                    <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                    {t('checking')}
                  </>
                ) : (
                  <>
                    <RefreshCw className="mr-2 h-3 w-3" />
                    {t('saveAndClose')}
                  </>
                )}
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={onCancel}>
              {tc('cancel')}
            </Button>
          </div>
        </div>
      </div>
      <div className={cn('p-4', isFullscreen && 'min-h-0 flex-1 p-0')}>
        <div
          className={cn(
            'overflow-hidden rounded-lg border',
            isFullscreen && 'h-full rounded-none border-0',
          )}
        >
          <iframe
            src={liveViewUrl}
            className={cn(
              'w-full border-0',
              isFullscreen ? 'h-full' : 'h-[70vh] min-h-[31.25rem] max-h-[56.25rem]',
            )}
            sandbox="allow-same-origin allow-scripts allow-forms allow-popups"
            allow="clipboard-read; clipboard-write; fullscreen"
            allowFullScreen
          />
        </div>
      </div>
    </div>
  );
}
