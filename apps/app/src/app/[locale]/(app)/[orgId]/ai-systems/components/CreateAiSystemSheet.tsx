'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

interface FoundationModel {
  name: string;
  provider: string;
  providerType: string;
  family: string;
  capabilities: string[];
  gpaiClassification: {
    isGpai: boolean;
    hasSystemicRisk: boolean;
    estimatedFlops: string | null;
  };
}

interface CreateAiSystemSheetProps {
  orgId: string;
}

export function CreateAiSystemSheet({ orgId }: CreateAiSystemSheetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [foundationModels, setFoundationModels] = useState<FoundationModel[]>([]);
  const [selectedModel, setSelectedModel] = useState<FoundationModel | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    provider: '',
    providerType: 'third_party',
    purpose: '',
    version: '',
  });
  const router = useRouter();
  const t = useTranslations('aiSystems');

  useEffect(() => {
    if (isOpen && foundationModels.length === 0) {
      fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333'}/v1/ai-systems/foundation-models`,
        {
          headers: { 'X-Organization-Id': orgId },
          credentials: 'include',
        },
      )
        .then((res) => res.json())
        .then((data) => setFoundationModels(data.data ?? []))
        .catch(() => {});
    }
  }, [isOpen, foundationModels.length, orgId]);

  const handleModelSelect = (modelName: string) => {
    if (!modelName) {
      setSelectedModel(null);
      return;
    }
    const model = foundationModels.find((m) => m.name === modelName);
    if (model) {
      setSelectedModel(model);
      setFormData((prev) => ({
        ...prev,
        provider: model.provider,
        providerType: model.providerType,
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);

    const data = {
      name: formData.name,
      description: formData.description || undefined,
      provider: formData.provider || undefined,
      providerType: formData.providerType || 'third_party',
      purpose: formData.purpose || undefined,
      version: formData.version || undefined,
    };

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333'}/v1/ai-systems`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Organization-Id': orgId,
          },
          body: JSON.stringify(data),
          credentials: 'include',
        },
      );

      if (res.ok) {
        setIsOpen(false);
        setSelectedModel(null);
        setFormData({
          name: '',
          description: '',
          provider: '',
          providerType: 'third_party',
          purpose: '',
          version: '',
        });
        router.refresh();
      }
    } catch (error) {
      console.error('Failed to create AI system:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
      >
        + {t('addSystem')}
      </button>
    );
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/50"
        onClick={() => setIsOpen(false)}
      />

      {/* Sheet */}
      <div className="fixed inset-y-0 right-0 z-50 w-full max-w-lg border-l bg-background shadow-xl">
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b px-6 py-4">
            <h2 className="text-lg font-semibold">{t('addSystem')}</h2>
            <button
              onClick={() => setIsOpen(false)}
              className="text-muted-foreground hover:text-foreground"
            >
              x
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-y-auto">
            <div className="flex-1 space-y-4 px-6 py-4">
              {/* Foundation Model Quick-Select */}
              {foundationModels.length > 0 && (
                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Quick Select Foundation Model
                  </label>
                  <select
                    value={selectedModel?.name ?? ''}
                    onChange={(e) => handleModelSelect(e.target.value)}
                    className="w-full rounded-md border px-3 py-2 text-sm"
                  >
                    <option value="">Custom / Not listed</option>
                    {foundationModels.map((m) => (
                      <option key={m.name} value={m.name}>
                        {m.name} ({m.provider})
                        {m.gpaiClassification.hasSystemicRisk ? ' — Systemic Risk' : ''}
                      </option>
                    ))}
                  </select>
                  {selectedModel && (
                    <div className="mt-2 rounded-md border border-primary/20 bg-primary/5 p-3 text-xs">
                      <div className="flex flex-wrap gap-1.5">
                        {selectedModel.gpaiClassification.isGpai && (
                          <span className="rounded-full bg-secondary px-2 py-0.5 font-medium text-secondary-foreground">
                            GPAI
                          </span>
                        )}
                        {selectedModel.gpaiClassification.hasSystemicRisk && (
                          <span className="rounded-full bg-destructive/15 px-2 py-0.5 font-semibold text-destructive">
                            Systemic Risk
                          </span>
                        )}
                        {selectedModel.capabilities.map((cap) => (
                          <span
                            key={cap}
                            className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground"
                          >
                            {cap}
                          </span>
                        ))}
                      </div>
                      <p className="mt-1.5 text-muted-foreground">
                        Known risks will be auto-added to the risk register upon classification.
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="mb-1 block text-sm font-medium">{t('name')} *</label>
                <input
                  name="name"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                  placeholder={t('namePlaceholder')}
                  className="w-full rounded-md border px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">{t('systemDescription')}</label>
                <textarea
                  name="description"
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
                  placeholder={t('descriptionPlaceholder')}
                  className="w-full rounded-md border px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">{t('provider')}</label>
                <input
                  name="provider"
                  value={formData.provider}
                  onChange={(e) => setFormData((p) => ({ ...p, provider: e.target.value }))}
                  placeholder={t('providerPlaceholder')}
                  className="w-full rounded-md border px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">{t('providerType')}</label>
                <select
                  name="providerType"
                  value={formData.providerType}
                  onChange={(e) => setFormData((p) => ({ ...p, providerType: e.target.value }))}
                  className="w-full rounded-md border px-3 py-2 text-sm"
                >
                  <option value="in_house">{t('providerTypes.inHouse')}</option>
                  <option value="third_party">{t('providerTypes.thirdParty')}</option>
                  <option value="open_source">{t('providerTypes.openSource')}</option>
                  <option value="modified_third_party">{t('providerTypes.modifiedThirdParty')}</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">{t('purpose')}</label>
                <textarea
                  name="purpose"
                  rows={2}
                  value={formData.purpose}
                  onChange={(e) => setFormData((p) => ({ ...p, purpose: e.target.value }))}
                  placeholder={t('purposePlaceholder')}
                  className="w-full rounded-md border px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">{t('version')}</label>
                <input
                  name="version"
                  value={formData.version}
                  onChange={(e) => setFormData((p) => ({ ...p, version: e.target.value }))}
                  placeholder="e.g. 2.1.0"
                  className="w-full rounded-md border px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="border-t px-6 py-4">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {isLoading ? t('creating') : t('addSystem')}
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
