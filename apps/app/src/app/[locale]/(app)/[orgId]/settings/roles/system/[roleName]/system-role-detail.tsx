'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import { Badge } from '@matproof/ui/badge';
import { Text } from '@matproof/ui';

interface SystemRoleDetailProps {
  permissions: Record<string, string[]>;
  description: string;
}

export function SystemRoleDetail({ permissions, description }: SystemRoleDetailProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Role Details</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <Text size="sm" weight="medium">
            Permissions
          </Text>
          <div className="rounded-md border">
            {Object.entries(permissions).map(([resource, actions]) => (
              <div
                key={resource}
                className="flex items-center justify-between border-b last:border-b-0 py-3 px-4"
              >
                <Text size="sm">
                  <span className="capitalize">{resource}</span>
                </Text>
                <div className="flex gap-1.5">
                  {(actions as string[]).map((action) => (
                    <Badge key={action} variant="secondary">
                      {action}
                    </Badge>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <Text size="xs" variant="muted">
            System roles cannot be edited. They are managed by the platform.
          </Text>
        </div>
      </CardContent>
    </Card>
  );
}
