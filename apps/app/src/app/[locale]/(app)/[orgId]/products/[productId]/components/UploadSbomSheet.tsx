'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

export function UploadSbomSheet({ productId, orgId }: { productId: string; orgId: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [fileName, setFileName] = useState('');
  const [fileContent, setFileContent] = useState<any>(null);
  const [format, setFormat] = useState('cyclonedx');
  const router = useRouter();
  const t = useTranslations('products');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target?.result as string);
        setFileContent(data);
        if (data.spdxVersion) setFormat('spdx');
        else setFormat('cyclonedx');
      } catch { alert('Invalid JSON file'); }
    };
    reader.readAsText(file);
  };

  const handleUpload = async () => {
    if (!fileContent) return;
    setIsLoading(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333'}/v1/products/${productId}/sboms/upload`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Organization-Id': orgId },
          body: JSON.stringify({ rawData: fileContent, format }),
          credentials: 'include',
        },
      );
      if (res.ok) { setIsOpen(false); setFileContent(null); setFileName(''); router.refresh(); }
    } catch (err) { console.error('Upload failed:', err); }
    finally { setIsLoading(false); }
  };

  if (!isOpen) {
    return (
      <button onClick={() => setIsOpen(true)} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
        {t('uploadSbom')}
      </button>
    );
  }

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/50" onClick={() => setIsOpen(false)} />
      <div className="fixed inset-y-0 right-0 z-50 w-full max-w-lg border-l bg-background shadow-xl">
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b px-6 py-4">
            <h2 className="text-lg font-semibold">{t('uploadSbom')}</h2>
            <button onClick={() => setIsOpen(false)} className="text-muted-foreground hover:text-foreground">x</button>
          </div>
          <div className="flex-1 space-y-4 px-6 py-4">
            <div>
              <label className="mb-1 block text-sm font-medium">{t('sbomFile')}</label>
              <input type="file" accept=".json" onChange={handleFileChange} className="w-full text-sm" />
              {fileName && <p className="mt-1 text-sm text-muted-foreground">{fileName}</p>}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">{t('sbomFormat')}</label>
              <select value={format} onChange={(e) => setFormat(e.target.value)} className="w-full rounded-md border px-3 py-2 text-sm">
                <option value="cyclonedx">CycloneDX</option>
                <option value="spdx">SPDX</option>
              </select>
            </div>
          </div>
          <div className="border-t px-6 py-4">
            <button onClick={handleUpload} disabled={!fileContent || isLoading} className="w-full rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
              {isLoading ? t('uploading') : t('uploadSbom')}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
