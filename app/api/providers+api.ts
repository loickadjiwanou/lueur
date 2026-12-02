import { getAvailability } from '@/lib/server/providers';
import type { ProvidersResponse } from '@/lib/types';

/**
 * GET /api/providers — indique quels fournisseurs ont une clé API configurée
 * côté serveur. Ne renvoie que des booléens : jamais les clés elles-mêmes.
 */
export function GET(): Response {
  const body: ProvidersResponse = { providers: getAvailability() };
  return Response.json(body, { headers: { 'Cache-Control': 'no-store' } });
}
