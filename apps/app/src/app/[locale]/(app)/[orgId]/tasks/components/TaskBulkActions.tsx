'use client';

import { Button } from '@matproof/ui/button';
import { Pencil, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

interface TaskBulkActionsProps {
  selectedTaskIds: string[];
  isEditing: boolean;
  onEdit: (isEditing: boolean) => void;
  onClearSelection: () => void;
}

export function TaskBulkActions({
  selectedTaskIds,
  isEditing,
  onEdit,
  onClearSelection,
}: TaskBulkActionsProps) {
  const t = useTranslations('tasks');
  const handleToggleEdit = () => {
    onEdit(!isEditing);
  };

  const handleClose = () => {
    onEdit(false);
    onClearSelection();
  };

  return (
    <div className="ml-auto flex items-center gap-2">
      {isEditing ? (
        <>
          <span className="text-xs text-muted-foreground">
            {t('itemsSelected', { count: selectedTaskIds.length })}
          </span>
          <Button variant="ghost" size="icon" onClick={handleClose}>
            <X className="h-4 w-4 text-muted-foreground" />
          </Button>
        </>
      ) : (
        <Button variant="ghost" size="icon" onClick={handleToggleEdit}>
          <Pencil className="h-4 w-4 text-muted-foreground" />
        </Button>
      )}
    </div>
  );
}

