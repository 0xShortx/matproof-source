'use client';

import { PageHeader, PageLayout } from '@matproof/ui';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@matproof/ui/tabs';

import { ScenarioCoverage, type CoverageData } from './scenario-coverage';
import { ScenariosCatalog, type Scenario } from './scenarios-catalog';

export function ScenariosView({
  scenarios,
  coverage,
  entitled,
}: {
  scenarios: Scenario[];
  coverage: CoverageData;
  entitled: boolean;
}) {
  return (
    <PageLayout>
      <PageHeader
        title="Scenarios"
        description="Threat-led ATT&CK scenario emulation — pick a threat actor, run the kill-chain against your estate, and see coverage. Maps to DORA Art. 25 scenario-based testing."
      />
      <Tabs defaultValue="catalog" className="space-y-4">
        <TabsList>
          <TabsTrigger value="catalog">Catalog</TabsTrigger>
          <TabsTrigger value="coverage">
            ATT&CK Coverage{coverage.totalRuns > 0 ? ` (${coverage.totalRuns})` : ''}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="catalog">
          <ScenariosCatalog scenarios={scenarios} entitled={entitled} />
        </TabsContent>
        <TabsContent value="coverage">
          <ScenarioCoverage data={coverage} />
        </TabsContent>
      </Tabs>
    </PageLayout>
  );
}
