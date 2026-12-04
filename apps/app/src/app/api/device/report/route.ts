import { db } from '@db/server';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

const deviceReportSchema = z.object({
  deviceId: z.string(),
  timestamp: z.string(),
  securityStatus: z.object({
    firewallEnabled: z.boolean(),
    diskEncryption: z.boolean(),
    automaticUpdates: z.boolean(),
    screenLock: z.boolean(),
  }),
  installedApps: z.array(
    z.object({
      name: z.string(),
      path: z.string(),
      version: z.string().optional(),
    })
  ).optional(),
  osVersion: z.string(),
  hostname: z.string(),
  organizationId: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const data = deviceReportSchema.parse(body);

    // Find or create the device check-in record
    const device = await db.deviceCheckIn.upsert({
      where: { deviceId: data.deviceId },
      update: {
        hostname: data.hostname,
        osVersion: data.osVersion,
        firewallEnabled: data.securityStatus.firewallEnabled,
        diskEncryption: data.securityStatus.diskEncryption,
        automaticUpdates: data.securityStatus.automaticUpdates,
        screenLock: data.securityStatus.screenLock,
        installedApps: data.installedApps ?? [],
        lastSeenAt: new Date(),
      },
      create: {
        deviceId: data.deviceId,
        hostname: data.hostname,
        osVersion: data.osVersion,
        firewallEnabled: data.securityStatus.firewallEnabled,
        diskEncryption: data.securityStatus.diskEncryption,
        automaticUpdates: data.securityStatus.automaticUpdates,
        screenLock: data.securityStatus.screenLock,
        installedApps: data.installedApps ?? [],
        organizationId: data.organizationId,
        lastSeenAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      deviceId: device.id,
      message: 'Device report received',
    });
  } catch (error) {
    console.error('Device report error:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: 'Invalid request data', details: error.issues },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    message: 'Matproof Device Report API',
    version: '1.0.0',
    endpoints: {
      POST: 'Submit device compliance report',
    },
  });
}
