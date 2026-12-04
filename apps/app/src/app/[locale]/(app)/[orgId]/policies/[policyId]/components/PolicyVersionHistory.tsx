'use client';

import { apiClient } from '@/lib/api-client';
import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import { ScrollArea } from '@matproof/ui/scroll-area';
import { HStack, Section, Stack, Text } from '@matproof/ui';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@matproof/ui/dialog';
import { format } from 'date-fns';
import {
  CalendarIcon,
  HistoryIcon,
  RotateCcwIcon,
  UserIcon,
  EyeIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';

interface PolicyVersionSummary {
  id: string;
  version: number;
  changelog: string | null;
  createdAt: string;
  publishedByMember: {
    id: string;
    user: { name: string };
  } | null;
}

interface PolicyVersionDetail extends PolicyVersionSummary {
  content: unknown[];
}

interface PolicyVersionHistoryProps {
  policyId: string;
  organizationId: string;
  onRestore?: () => void;
}

export function PolicyVersionHistory({
  policyId,
  organizationId,
  onRestore,
}: PolicyVersionHistoryProps) {
  const t = useTranslations('policies');
  const [versions, setVersions] = useState<PolicyVersionSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedVersion, setSelectedVersion] = useState<PolicyVersionDetail | null>(null);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  const loadVersions = useCallback(async () => {
    setIsLoading(true);
    const response = await apiClient.get<{ versions: PolicyVersionSummary[]; total: number }>(
      `/v1/policies/${policyId}/versions`,
      organizationId,
    );
    if (response.data) {
      setVersions(response.data.versions);
      setTotal(response.data.total);
    }
    setIsLoading(false);
  }, [policyId, organizationId]);

  useEffect(() => {
    loadVersions();
  }, [loadVersions]);

  const handleViewVersion = async (versionId: string) => {
    const response = await apiClient.get<PolicyVersionDetail>(
      `/v1/policies/${policyId}/versions/${versionId}`,
      organizationId,
    );
    if (response.data) {
      setSelectedVersion(response.data);
      setIsViewOpen(true);
    }
  };

  const handleRestore = async (versionId: string) => {
    setIsRestoring(true);
    const response = await apiClient.post(
      `/v1/policies/${policyId}/versions/${versionId}/restore`,
      {},
      organizationId,
    );
    setIsRestoring(false);
    if (!response.error) {
      setIsViewOpen(false);
      onRestore?.();
    }
  };

  return (
    <>
      <Section title={t('versions.title')}>
        <ScrollArea>
          {isLoading ? (
            <div className="py-12">
              <Stack gap="sm" align="center">
                <Text size="sm" variant="muted">
                  {t('versions.loading')}
                </Text>
              </Stack>
            </div>
          ) : versions.length > 0 ? (
            <div className="max-h-[500px] divide-y">
              {versions.map((version) => (
                <div key={version.id} className="py-4">
                  <HStack gap="4" align="start">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                      <Text size="sm" weight="semibold">
                        v{version.version}
                      </Text>
                    </div>
                    <div className="flex-1">
                      <Stack gap="2">
                        <HStack justify="between" align="center">
                          <HStack gap="2" align="center">
                            <Text size="sm" weight="medium">
                              {t('versions.versionLabel', { version: version.version })}
                            </Text>
                            {version.version === versions[0]?.version && (
                              <Badge variant="outline" className="text-xs bg-primary/10 text-primary">
                                {t('versions.latest')}
                              </Badge>
                            )}
                          </HStack>
                          <HStack gap="2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleViewVersion(version.id)}
                            >
                              <EyeIcon className="mr-1 h-3 w-3" />
                              {t('versions.view')}
                            </Button>
                          </HStack>
                        </HStack>

                        {version.changelog && (
                          <Text size="sm" variant="muted">
                            {version.changelog}
                          </Text>
                        )}

                        <HStack gap="4" wrap="wrap">
                          <HStack gap="1" align="center">
                            <CalendarIcon className="h-3 w-3 text-muted-foreground" />
                            <Text size="xs" variant="muted">
                              {format(new Date(version.createdAt), 'MMM d, yyyy h:mm a')}
                            </Text>
                          </HStack>
                          {version.publishedByMember && (
                            <HStack gap="1" align="center">
                              <UserIcon className="h-3 w-3 text-muted-foreground" />
                              <Text size="xs" variant="muted">
                                {version.publishedByMember.user.name}
                              </Text>
                            </HStack>
                          )}
                        </HStack>
                      </Stack>
                    </div>
                  </HStack>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-12">
              <Stack gap="sm" align="center">
                <HistoryIcon className="text-muted-foreground h-8 w-8" />
                <Text size="sm" weight="medium">
                  {t('versions.noVersions')}
                </Text>
                <Text size="xs" variant="muted">
                  {t('versions.noVersionsDesc')}
                </Text>
              </Stack>
            </div>
          )}
        </ScrollArea>
      </Section>

      {/* Version detail dialog */}
      <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {selectedVersion
                ? t('versions.versionLabel', { version: selectedVersion.version })
                : ''}
            </DialogTitle>
            <DialogDescription>
              {selectedVersion?.changelog || t('versions.noChangelog')}
            </DialogDescription>
          </DialogHeader>

          {selectedVersion && (
            <div className="bg-muted/40 rounded-md p-4 text-sm">
              <Text size="xs" variant="muted" weight="medium">
                {t('versions.contentPreview')}
              </Text>
              <div className="mt-2 max-h-[400px] overflow-y-auto">
                <pre className="whitespace-pre-wrap text-xs">
                  {extractTextFromContent(selectedVersion.content)}
                </pre>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsViewOpen(false)}>
              {t('versions.close')}
            </Button>
            {selectedVersion && (
              <Button
                variant="default"
                onClick={() => handleRestore(selectedVersion.id)}
                disabled={isRestoring}
              >
                <RotateCcwIcon className="mr-1 h-3 w-3" />
                {isRestoring ? t('versions.restoring') : t('versions.restore')}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function extractTextFromContent(content: unknown): string {
  if (!content) return '';
  const nodes = Array.isArray(content) ? content : [content];

  const extract = (node: unknown): string => {
    if (!node || typeof node !== 'object') return '';
    const n = node as Record<string, unknown>;
    if (n.type === 'text' && typeof n.text === 'string') return n.text;
    if (Array.isArray(n.content)) {
      const texts = n.content.map(extract).filter(Boolean);
      switch (n.type) {
        case 'heading':
          return '\n' + texts.join('') + '\n';
        case 'paragraph':
          return texts.join('') + '\n';
        case 'listItem':
          return '- ' + texts.join('') + '\n';
        default:
          return texts.join('');
      }
    }
    return '';
  };

  return nodes.map(extract).join('').trim();
}
