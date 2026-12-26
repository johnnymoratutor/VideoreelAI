import {
  type EditorialConfig,
  type InstagramInsightsSnapshot,
  instagramInsightsSnapshotSchema,
} from '../schema/automation.schema';

/**
 * Fetches official Instagram Reels Insights (views, reach, likes, comments, shares, saved)
 * when live mode is authorized, or returns an honest dry-run snapshot with 0 external calls.
 */
export async function fetchReelInsights(
  mediaId: string | undefined,
  config: EditorialConfig,
): Promise<InstagramInsightsSnapshot> {
  const now = new Date().toISOString();
  const accessToken = process.env.INSTAGRAM_ACCESS_TOKEN;

  if (
    !mediaId ||
    mediaId.startsWith('dryrun-') ||
    config.publishMode !== 'live' ||
    process.env.INSTAGRAM_PUBLISH_MODE !== 'live' ||
    !accessToken
  ) {
    return instagramInsightsSnapshotSchema.parse({
      views: 0,
      reach: 0,
      likes: 0,
      comments: 0,
      shares: 0,
      saved: 0,
      fetchedAt: now,
      source: 'dry-run-unavailable',
    });
  }

  const apiVersion = process.env.META_GRAPH_API_VERSION || 'v27.0';
  const host =
    config.loginRoute === 'instagram-login-url'
      ? 'https://graph.instagram.com'
      : 'https://graph.facebook.com';

  const metrics = 'views,reach,likes,comments,shares,saved';
  const res = await fetch(
    `${host}/${apiVersion}/${mediaId}/insights?metric=${metrics}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );
  if (!res.ok) {
    throw new Error(`Error consultando Insights en Meta (${res.status}).`);
  }
  const json = (await res.json()) as {
    data?: Array<{ name?: string; values?: Array<{ value?: number }> }>;
  };

  const map = new Map<string, number>();
  for (const row of json.data ?? []) {
    if (row.name) {
      map.set(row.name, Number(row.values?.[0]?.value ?? 0));
    }
  }

  return instagramInsightsSnapshotSchema.parse({
    views: map.get('views') ?? 0,
    reach: map.get('reach') ?? 0,
    likes: map.get('likes') ?? 0,
    comments: map.get('comments') ?? 0,
    shares: map.get('shares') ?? 0,
    saved: map.get('saved') ?? 0,
    fetchedAt: now,
    source: 'meta-graph-api',
  });
}
