'use client';

import {
  removeOrganizationLogoAction,
  updateOrganizationLogoAction,
} from '@/actions/organization/update-organization-logo-action';
import { Button } from '@matproof/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@matproof/ui/card';
import { ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

interface UpdateOrganizationLogoProps {
  currentLogoUrl: string | null;
}

export function UpdateOrganizationLogo({ currentLogoUrl }: UpdateOrganizationLogoProps) {
  const t = useTranslations('settings');
  const tc = useTranslations('common');
  const tt = useTranslations('toasts');

  const [previewUrl, setPreviewUrl] = useState<string | null>(currentLogoUrl);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const uploadLogo = useAction(updateOrganizationLogoAction, {
    onSuccess: (result) => {
      if (result.data?.logoUrl) {
        setPreviewUrl(result.data.logoUrl);
      }
      toast.success(tt('logoUpdated'));
    },
    onError: (error) => {
      toast.error(error.error.serverError || tt('logoUploadFailed'));
    },
  });

  const removeLogo = useAction(removeOrganizationLogoAction, {
    onSuccess: () => {
      setPreviewUrl(null);
      toast.success(tt('logoRemoved'));
    },
    onError: () => {
      toast.error(tt('logoRemoveFailed'));
    },
  });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error(tt('selectImageFile'));
      return;
    }

    // Validate file size (2MB)
    if (file.size > 2 * 1024 * 1024) {
      toast.error(tt('logoTooLarge'));
      return;
    }

    // Convert to base64
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string).split(',')[1];
      uploadLogo.execute({
        fileName: file.name,
        fileType: file.type,
        fileData: base64,
      });
    };
    reader.readAsDataURL(file);

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const isLoading = uploadLogo.status === 'executing' || removeLogo.status === 'executing';

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('organizationLogo')}</CardTitle>
        <CardDescription>
          <div className="max-w-[600px]">
            {t('organizationLogoDescription')}
          </div>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-4">
          {/* Logo preview */}
          <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted">
            {previewUrl ? (
              <Image
                src={previewUrl}
                alt="Organization logo"
                fill
                className="object-contain p-2"
                unoptimized
              />
            ) : (
              <ImagePlus className="h-8 w-8 text-muted-foreground/50" />
            )}
          </div>

          {/* Upload controls */}
          <div className="flex flex-col gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
              disabled={isLoading}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={isLoading}
            >
              {uploadLogo.status === 'executing' ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t('uploading')}
                </>
              ) : (
                t('uploadLogo')
              )}
            </Button>
            {previewUrl && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => removeLogo.execute({})}
                disabled={isLoading}
                className="text-destructive hover:text-destructive"
              >
                {removeLogo.status === 'executing' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t('removing')}
                  </>
                ) : (
                  <>
                    <Trash2 className="h-4 w-4" />
                    {tc('delete')}
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </CardContent>
      <CardFooter>
        <div className="text-muted-foreground text-xs">
          {t('organizationLogoHint')}
        </div>
      </CardFooter>
    </Card>
  );
}

