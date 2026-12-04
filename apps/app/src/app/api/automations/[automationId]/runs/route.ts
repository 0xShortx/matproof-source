import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ automationId: string }> }
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { automationId } = await params;

    // Verify the user belongs to the org that owns this automation
    const automation = await db.evidenceAutomation.findFirst({
      where: {
        id: automationId,
        task: {
          organization: {
            members: {
              some: { userId: session.user.id, deactivated: false },
            },
          },
        },
      },
      select: { id: true },
    });

    if (!automation) {
      return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
    }

    const runs = await db.evidenceAutomationRun.findMany({
      where: {
        evidenceAutomationId: automationId,
      },
      include: {
        evidenceAutomation: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 50,
    });

    return NextResponse.json({ success: true, runs });
  } catch (error) {
    console.error('Failed to fetch automation runs:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch runs' },
      { status: 500 }
    );
  }
}



