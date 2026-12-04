'use client';

import { Button } from '@matproof/ui/button';
import { Badge } from '@matproof/ui/badge';
import { Input } from '@matproof/ui/input';
import { Label } from '@matproof/ui/label';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@matproof/ui/sheet';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@matproof/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@matproof/ui';
import { Plus, ClipboardCheck, CheckCircle2, Trash2 } from 'lucide-react';
import { Fragment, useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api } from '@/lib/api-client';

type TestType = 'design' | 'operating_effectiveness';
type TestMethod = 'inquiry' | 'observation' | 'inspection' | 'reperformance';
type TestStatus = 'draft' | 'in_progress' | 'completed' | 'reviewed';
type SampleResult = 'pass' | 'fail' | 'not_applicable';

interface ControlTestSample {
  id: string;
  sampleRef: string;
  result: SampleResult;
  note: string | null;
}

interface ControlTest {
  id: string;
  name: string;
  testType: TestType;
  method: TestMethod;
  status: TestStatus;
  testDate: string;
  populationSize: number | null;
  sampleSize: number | null;
  exceptionsCount: number;
  conclusion: string | null;
  samples: ControlTestSample[];
}

const statusVariant: Record<TestStatus, 'secondary' | 'default' | 'outline'> = {
  draft: 'outline',
  in_progress: 'secondary',
  completed: 'default',
  reviewed: 'default',
};

const resultVariant: Record<SampleResult, 'default' | 'destructive' | 'secondary'> = {
  pass: 'default',
  fail: 'destructive',
  not_applicable: 'secondary',
};

interface Props {
  controlId: string;
  orgId: string;
}

export function ControlTestsTab({ controlId, orgId }: Props) {
  const [tests, setTests] = useState<ControlTest[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await api.get<{ data: ControlTest[] }>(
      `/v1/control-tests?controlId=${controlId}`,
      orgId,
    );
    setTests(res.data?.data ?? []);
    setLoading(false);
  }, [controlId, orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">Operating-effectiveness tests</span>
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="mr-1 h-4 w-4" /> New test
        </Button>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : tests.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No tests yet. Record a sampling-based test to evidence this control&apos;s
          operating effectiveness.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Test</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Sample</TableHead>
              <TableHead>Exceptions</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tests.map((t) => (
              <Fragment key={t.id}>
                <TableRow
                  className="cursor-pointer"
                  onClick={() => setExpanded(expanded === t.id ? null : t.id)}
                >
                  <TableCell className="font-medium">{t.name}</TableCell>
                  <TableCell className="capitalize">
                    {t.testType.replace('_', ' ')}
                  </TableCell>
                  <TableCell>{new Date(t.testDate).toLocaleDateString()}</TableCell>
                  <TableCell>
                    {t.sampleSize ?? 0}
                    {t.populationSize ? ` / ${t.populationSize}` : ''}
                  </TableCell>
                  <TableCell>
                    {t.exceptionsCount > 0 ? (
                      <Badge variant="destructive">{t.exceptionsCount}</Badge>
                    ) : (
                      '0'
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusVariant[t.status]} className="capitalize">
                      {t.status.replace('_', ' ')}
                    </Badge>
                  </TableCell>
                </TableRow>
                {expanded === t.id && (
                  <TableRow>
                    <TableCell colSpan={6} className="bg-muted/30">
                      <TestDetail test={t} orgId={orgId} onChange={load} />
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      )}

      <CreateTestSheet
        controlId={controlId}
        orgId={orgId}
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={load}
      />
    </div>
  );
}

function TestDetail({
  test,
  orgId,
  onChange,
}: {
  test: ControlTest;
  orgId: string;
  onChange: () => Promise<void>;
}) {
  const [sampleRef, setSampleRef] = useState('');
  const [result, setResult] = useState<SampleResult>('pass');
  const [busy, setBusy] = useState(false);
  const locked = test.status === 'reviewed';

  const addSample = async () => {
    if (!sampleRef.trim()) return;
    setBusy(true);
    const res = await api.post(
      `/v1/control-tests/${test.id}/samples`,
      { sampleRef, result },
      orgId,
    );
    setBusy(false);
    if (res.error) return toast.error(res.error);
    setSampleRef('');
    await onChange();
  };

  const removeSample = async (sampleId: string) => {
    const res = await api.delete(`/v1/control-tests/${test.id}/samples/${sampleId}`, orgId);
    if (res.error) return toast.error(res.error);
    await onChange();
  };

  const transition = async (status: TestStatus) => {
    const res = await api.patch(`/v1/control-tests/${test.id}`, { status }, orgId);
    if (res.error) return toast.error(res.error);
    await onChange();
  };

  const review = async () => {
    const res = await api.post(`/v1/control-tests/${test.id}/review`, {}, orgId);
    if (res.error) return toast.error(res.error);
    // Produce a non-repudiable Ed25519 signature over the test snapshot.
    const sigRes = await api.post(
      '/v1/signatures',
      {
        entityType: 'control_test',
        entityId: test.id,
        content: {
          testId: test.id,
          name: test.name,
          testType: test.testType,
          method: test.method,
          conclusion: test.conclusion,
          sampleSize: test.sampleSize,
          exceptionsCount: test.exceptionsCount,
          samples: test.samples.map((s) => ({ ref: s.sampleRef, result: s.result })),
        },
      },
      orgId,
    );
    if (sigRes.error) {
      toast.success('Test reviewed (signing key not configured — sign-off unsigned)');
    } else {
      toast.success('Test reviewed and cryptographically signed off');
    }
    await onChange();
  };

  return (
    <div className="space-y-3 py-2">
      <div className="space-y-1">
        {test.samples.length === 0 ? (
          <p className="text-sm text-muted-foreground">No samples recorded.</p>
        ) : (
          test.samples.map((s) => (
            <div key={s.id} className="flex items-center gap-2 text-sm">
              <Badge variant={resultVariant[s.result]} className="capitalize">
                {s.result.replace('_', ' ')}
              </Badge>
              <span className="font-mono">{s.sampleRef}</span>
              {s.note && <span className="text-muted-foreground">— {s.note}</span>}
              {!locked && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => removeSample(s.id)}
                  aria-label="Remove sample"
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              )}
            </div>
          ))
        )}
      </div>

      {!locked && (
        <div className="flex items-end gap-2">
          <div className="space-y-1">
            <Label className="text-xs">Sample reference</Label>
            <Input
              value={sampleRef}
              onChange={(e) => setSampleRef(e.target.value)}
              placeholder="e.g. ticket #4821"
              className="h-8 w-48"
            />
          </div>
          <Select value={result} onValueChange={(v) => setResult(v as SampleResult)}>
            <SelectTrigger className="h-8 w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="pass">Pass</SelectItem>
              <SelectItem value="fail">Fail</SelectItem>
              <SelectItem value="not_applicable">N/A</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" disabled={busy} onClick={addSample}>
            Add sample
          </Button>
        </div>
      )}

      <div className="flex items-center gap-2 pt-1">
        {test.status === 'draft' && (
          <Button size="sm" variant="outline" onClick={() => transition('in_progress')}>
            Start testing
          </Button>
        )}
        {test.status === 'in_progress' && (
          <Button size="sm" variant="outline" onClick={() => transition('completed')}>
            Mark complete
          </Button>
        )}
        {test.status === 'completed' && (
          <Button size="sm" onClick={review}>
            <CheckCircle2 className="mr-1 h-4 w-4" /> Review &amp; sign off
          </Button>
        )}
        {test.status === 'reviewed' && (
          <span className="text-sm text-muted-foreground">Reviewed — locked.</span>
        )}
      </div>
    </div>
  );
}

function CreateTestSheet({
  controlId,
  orgId,
  open,
  onOpenChange,
  onCreated,
}: {
  controlId: string;
  orgId: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onCreated: () => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [testType, setTestType] = useState<TestType>('operating_effectiveness');
  const [method, setMethod] = useState<TestMethod>('inspection');
  const [populationSize, setPopulationSize] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!name.trim()) return toast.error('Name is required');
    setBusy(true);
    const res = await api.post(
      '/v1/control-tests',
      {
        controlId,
        name,
        testType,
        method,
        testDate: new Date().toISOString(),
        ...(populationSize ? { populationSize: Number(populationSize) } : {}),
      },
      orgId,
    );
    setBusy(false);
    if (res.error) return toast.error(res.error);
    toast.success('Test created');
    setName('');
    setPopulationSize('');
    onOpenChange(false);
    await onCreated();
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>New control test</SheetTitle>
        </SheetHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-1">
            <Label>Name</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Q2 access-review operating-effectiveness test"
            />
          </div>
          <div className="space-y-1">
            <Label>Type</Label>
            <Select value={testType} onValueChange={(v) => setTestType(v as TestType)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="design">Design effectiveness</SelectItem>
                <SelectItem value="operating_effectiveness">
                  Operating effectiveness
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Method</Label>
            <Select value={method} onValueChange={(v) => setMethod(v as TestMethod)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="inquiry">Inquiry</SelectItem>
                <SelectItem value="observation">Observation</SelectItem>
                <SelectItem value="inspection">Inspection</SelectItem>
                <SelectItem value="reperformance">Reperformance</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Population size (optional)</Label>
            <Input
              type="number"
              value={populationSize}
              onChange={(e) => setPopulationSize(e.target.value)}
              placeholder="e.g. 240"
            />
          </div>
          <Button disabled={busy} onClick={submit} className="w-full">
            Create test
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
