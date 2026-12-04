/**
 * Scaleway API response types.
 *
 * Only the fields we actually consume are typed. The rest is `unknown` on purpose —
 * this keeps us honest about what data we rely on and makes API changes visible.
 */

// ============================================================================
// Common
// ============================================================================

export interface ScalewayPaginatedResponse<T> {
  total_count: number;
  // The data array key varies per endpoint (projects, users, applications, …)
  // so consumers narrow it themselves.
  [key: string]: T[] | number;
}

export interface ScalewayError {
  message: string;
  type?: string;
  details?: unknown;
}

// ============================================================================
// Account / Projects
// ============================================================================

export interface ScalewayProject {
  id: string;
  name: string;
  organization_id: string;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface ScalewayProjectsList {
  total_count: number;
  projects: ScalewayProject[];
}

// ============================================================================
// Scaleway regions & zones (the ones we support)
// ============================================================================

export type ScalewayRegion = 'fr-par' | 'nl-ams' | 'pl-waw';

export type ScalewayZone =
  | 'fr-par-1'
  | 'fr-par-2'
  | 'fr-par-3'
  | 'nl-ams-1'
  | 'nl-ams-2'
  | 'nl-ams-3'
  | 'pl-waw-1'
  | 'pl-waw-2'
  | 'pl-waw-3';

export const SCALEWAY_REGIONS: ScalewayRegion[] = ['fr-par', 'nl-ams', 'pl-waw'];

/** Zones per region (used for Instance / zonal APIs). */
export const SCALEWAY_ZONES_BY_REGION: Record<ScalewayRegion, ScalewayZone[]> = {
  'fr-par': ['fr-par-1', 'fr-par-2', 'fr-par-3'],
  'nl-ams': ['nl-ams-1', 'nl-ams-2', 'nl-ams-3'],
  'pl-waw': ['pl-waw-1', 'pl-waw-2', 'pl-waw-3'],
};
