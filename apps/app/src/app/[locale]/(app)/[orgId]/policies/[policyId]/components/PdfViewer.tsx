'use client';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@matproof/ui';
import {
  DocumentPdf,
  Launch,
  OverflowMenuVertical,
  TrashCan,
  Upload,
} from '@matproof/ui/icons';
import { Loader2 } from 'lucide-react';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { useEffect, useRef, useState } from 'react';
import Dropzone from 'react-dropzone';
import { toast } from 'sonner';
import { getPolicyPdfUrlAction } from '../actions/get-policy-pdf-url';
import { uploadPolicyPdfAction } from '../actions/upload-policy-pdf';
import { deletePolicyPdfAction } from '../actions/delete-policy-pdf';

interface PdfViewerProps {
  policyId: string;
  pdfUrl?: string | null; // This prop contains the S3 Key
  isPendingApproval: boolean;
  onMutate?: () => void;
}

export function PdfViewer({ policyId, pdfUrl, isPendingApproval, onMutate }: PdfViewerProps) {
  const t = useTranslations('policies');
  const tc = useTranslations('common');
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [isUrlLoading, setUrlLoading] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { execute: getUrl } = useAction(getPolicyPdfUrlAction, {
    onSuccess: (result) => {
      const url = result?.data?.data ?? null;
      if (result?.data?.success && url) {
        setSignedUrl(url);
      } else {
        setSignedUrl(null);
      }
    },
    onError: () => toast.error(t('couldNotLoadPolicyDocument')),
    onSettled: () => setUrlLoading(false),
  });

  // Fetch the secure, temporary URL when the component loads with an S3 key.
  useEffect(() => {
    if (pdfUrl) {
      getUrl({ policyId });
    } else {
      setUrlLoading(false);
    }
  }, [pdfUrl, policyId, getUrl]);

  const { execute: upload, status: uploadStatus } = useAction(uploadPolicyPdfAction, {
    onSuccess: () => {
      toast.success(t('pdfUploadedSuccess'));
      setFiles([]);
      onMutate?.();
    },
    onError: (error) => toast.error(error.error.serverError || t('failedToUploadPdf')),
  });

  const { execute: deletePdf, status: deleteStatus } = useAction(deletePolicyPdfAction, {
    onSuccess: () => {
      toast.success(t('pdfDeletedSuccess'));
      setSignedUrl(null);
      onMutate?.();
    },
    onError: (error) => toast.error(error.error.serverError || t('failedToDeletePdf')),
  });

  const handleReplaceClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = e.target.files;
    if (selectedFiles && selectedFiles.length > 0) {
      const file = selectedFiles[0];
      if (file.size > 100 * 1024 * 1024) {
        toast.error(t('fileSizeTooLarge'));
        return;
      }
      handleUpload([file]);
    }
    // Reset input so the same file can be selected again
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Handle file upload from FileUploader component
  const handleUpload = async (uploadFiles: File[]) => {
    if (!uploadFiles.length) return;
    const file = uploadFiles[0]; // Only handle first file since we accept single files

    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const base64Data = (reader.result as string).split(',')[1];
      upload({
        policyId,
        fileName: file.name,
        fileType: file.type,
        fileData: base64Data,
      });
    };
    reader.onerror = () => toast.error(t('failedToReadFile'));
  };

  // Handle direct drop on main card area
  const handleMainCardDrop = (acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) {
      toast.error(t('noValidPdfSelected'));
      return;
    }

    if (acceptedFiles.length > 1) {
      toast.error(t('uploadOnePdfAtATime'));
      return;
    }

    const file = acceptedFiles[0];
    if (file.size > 100 * 1024 * 1024) {
      toast.error(t('fileSizeTooLarge'));
      return;
    }

    handleUpload(acceptedFiles);
  };

  const isUploading = uploadStatus === 'executing';
  const isDeleting = deleteStatus === 'executing';

  const fileName = pdfUrl?.split('/').pop() || '';
  const MAX_FILENAME_LENGTH = 50;
  const truncatedFileName =
    fileName.length > MAX_FILENAME_LENGTH
      ? `${fileName.substring(0, MAX_FILENAME_LENGTH)}...`
      : fileName;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="min-w-0 flex-1">
            <CardTitle>
              {signedUrl ? (
                <a
                  href={signedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline cursor-pointer flex items-center gap-2 min-w-0"
                  title={fileName}
                >
                  <span className="truncate">{truncatedFileName}</span>
                  <Launch size={16} className="shrink-0" />
                </a>
              ) : (
                <span className="truncate" title={fileName}>
                  {truncatedFileName}
                </span>
              )}
            </CardTitle>
          </div>
          {pdfUrl && !isPendingApproval && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf"
                onChange={handleFileInputChange}
                className="hidden"
                disabled={isUploading || isDeleting}
              />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    aria-label="More actions"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
                    disabled={isUploading || isDeleting}
                  >
                    {isDeleting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <OverflowMenuVertical size={16} />
                    )}
                    <span className="sr-only">{t('openMenu')}</span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={handleReplaceClick}
                    disabled={isUploading || isDeleting}
                  >
                    <Upload size={16} />
                    {t('replace')}
                  </DropdownMenuItem>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        disabled={isUploading || isDeleting}
                      >
                        <TrashCan size={16} />
                        {tc('delete')}
                      </DropdownMenuItem>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>{t('deletePdfTitle')}</AlertDialogTitle>
                        <AlertDialogDescription>
                          {t('deletePdfDescription')}
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>{tc('cancel')}</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => deletePdf({ policyId })}
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          disabled={isDeleting}
                        >
                          {isDeleting ? t('deleting') : tc('delete')}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
        {pdfUrl ? (
          <div className="space-y-4">
            {isUrlLoading ? (
              <div className="flex h-[800px] w-full items-center justify-center rounded-md border">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : signedUrl ? (
              <div className="relative">
                <iframe
                  key={signedUrl}
                  src={`${signedUrl}#toolbar=0&navpanes=0&scrollbar=0`}
                  className="h-[800px] w-full rounded-md border"
                  title="Policy PDF"
                  onError={() => {
                    console.error('PDF failed to load in iframe, trying fallback');
                  }}
                />
              </div>
            ) : (
              <div className="flex h-[800px] w-full flex-col items-center justify-center rounded-md border text-center">
                <DocumentPdf size={48} className="text-destructive" />
                <p className="mt-4 font-semibold">{t('couldNotLoadPdf')}</p>
                <p className="text-sm text-muted-foreground">
                  {t('documentMightBeMissing')}
                </p>
              </div>
            )}
            {!isPendingApproval && (
              <Dropzone
                onDrop={handleMainCardDrop}
                accept={{ 'application/pdf': [] }}
                maxSize={100 * 1024 * 1024}
                maxFiles={1}
                multiple={false}
                disabled={isUploading || isDeleting}
              >
                {({ getRootProps, getInputProps, isDragActive }) => (
                  <div
                    {...getRootProps()}
                    className={cn(
                      'cursor-pointer rounded-md border-2 border-dashed p-4 text-center transition-colors',
                      isDragActive
                        ? 'border-primary bg-primary/10 dark:border-primary dark:bg-primary/10'
                        : 'border-primary/30 hover:border-primary/50 dark:border-primary/30 dark:hover:border-primary/50',
                      (isUploading || isDeleting) && 'pointer-events-none opacity-60',
                    )}
                  >
                    <input {...getInputProps()} />
                    <p className="text-sm text-muted-foreground">
                      {isUploading
                        ? t('uploadingNewPdf')
                        : isDeleting
                          ? t('deletingPdf')
                          : isDragActive
                            ? t('dropNewPdfToReplace')
                            : t('dragDropToReplace')}
                    </p>
                  </div>
                )}
              </Dropzone>
            )}
          </div>
        ) : !isPendingApproval ? (
          <Dropzone
            onDrop={handleMainCardDrop}
            accept={{ 'application/pdf': [] }}
            maxSize={100 * 1024 * 1024}
            maxFiles={1}
            multiple={false}
            disabled={isUploading || isDeleting}
          >
            {({ getRootProps, getInputProps, isDragActive }) => (
              <div
                {...getRootProps()}
                className={cn(
                  'flex cursor-pointer flex-col items-center justify-center space-y-4 rounded-md border-2 border-dashed p-12 text-center transition-colors',
                  isDragActive
                    ? 'border-primary bg-primary/10 dark:border-primary dark:bg-primary/10'
                    : 'border-primary/30 hover:border-primary/50 dark:border-primary/30 dark:hover:border-primary/50',
                  (isUploading || isDeleting) && 'pointer-events-none opacity-60',
                )}
              >
                <input {...getInputProps()} />
                {isUploading ? (
                  <Loader2 className="h-12 w-12 animate-spin text-primary" />
                ) : (
                  <DocumentPdf size={48} className="text-primary" />
                )}
                <h3 className="text-lg font-semibold">
                  {isUploading
                    ? t('uploadingPdf')
                    : isDragActive
                      ? t('dropYourPdfHere')
                      : t('noPdfUploaded')}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {isUploading
                    ? t('pleaseWaitUploading')
                    : isDragActive
                      ? t('releaseToUpload')
                      : t('dragDropPdf')}
                </p>
              </div>
            )}
          </Dropzone>
        ) : (
          <div className="flex flex-col items-center justify-center space-y-4 rounded-md border-2 border-dashed border-muted p-12 text-center">
            <DocumentPdf size={48} className="text-muted-foreground" />
            <h3 className="text-lg font-semibold">{t('noPdfUploaded')}</h3>
            <p className="text-sm text-muted-foreground">
              {t('pdfRequired')}
            </p>
          </div>
        )}
        </div>
      </CardContent>
    </Card>
  );
}
