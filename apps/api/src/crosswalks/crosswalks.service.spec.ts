jest.mock('@matproof/db', () => ({
  db: {
    requirementCrosswalk: {
      findMany: jest.fn(),
    },
  },
}));

import { db } from '@matproof/db';
import { CrosswalksService } from './crosswalks.service';

describe('CrosswalksService', () => {
  let service: CrosswalksService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new CrosswalksService();
  });

  describe('listAll', () => {
    it('returns rows ordered by createdAt with framework names hydrated', async () => {
      const rows = [
        {
          id: 'cwlk_1',
          sourceRequirement: {
            id: 'rq_a',
            name: 'Risk Assessment',
            identifier: 'ISO/IEC 42001:2023 Clause 6.1.2',
            framework: { id: 'frk_iso42k', name: 'ISO 42001' },
          },
          targetRequirement: {
            id: 'rq_b',
            name: 'Risk Management System',
            identifier: 'EUAIA-Art.9(1)',
            framework: { id: 'frk_euaia', name: 'EU AI Act' },
          },
          evidenceInheritance: 'partial',
        },
      ];
      (db.requirementCrosswalk.findMany as jest.Mock).mockResolvedValue(rows);

      const result = await service.listAll();

      expect(result.data).toEqual(rows);
      expect(result.total).toBe(1);
      const callArg = (db.requirementCrosswalk.findMany as jest.Mock).mock.calls[0][0];
      expect(callArg.orderBy).toEqual({ createdAt: 'asc' });
    });
  });

  describe('findByRequirement', () => {
    it('returns outgoing and incoming crosswalks in a single shape', async () => {
      (db.requirementCrosswalk.findMany as jest.Mock)
        .mockResolvedValueOnce([{ id: 'cwlk_out_1' }]) // outgoing
        .mockResolvedValueOnce([{ id: 'cwlk_in_1' }]); // incoming

      const result = await service.findByRequirement('rq_x');

      expect(result.requirementId).toBe('rq_x');
      expect(result.outgoing).toHaveLength(1);
      expect(result.incoming).toHaveLength(1);

      const [outgoingCall, incomingCall] = (
        db.requirementCrosswalk.findMany as jest.Mock
      ).mock.calls;
      expect(outgoingCall[0].where).toEqual({ sourceRequirementId: 'rq_x' });
      expect(incomingCall[0].where).toEqual({ targetRequirementId: 'rq_x' });
    });

    it('runs both queries in parallel (no n+1)', async () => {
      let resolvedOutgoing: (() => void) | null = null;
      let resolvedIncoming: (() => void) | null = null;
      const outgoingPromise = new Promise<unknown[]>((r) => {
        resolvedOutgoing = () => r([]);
      });
      const incomingPromise = new Promise<unknown[]>((r) => {
        resolvedIncoming = () => r([]);
      });
      (db.requirementCrosswalk.findMany as jest.Mock)
        .mockReturnValueOnce(outgoingPromise)
        .mockReturnValueOnce(incomingPromise);

      const resultPromise = service.findByRequirement('rq_x');

      // Both queries should have been kicked off before either resolves.
      expect(db.requirementCrosswalk.findMany).toHaveBeenCalledTimes(2);

      resolvedOutgoing!();
      resolvedIncoming!();
      await resultPromise;
    });
  });
});
