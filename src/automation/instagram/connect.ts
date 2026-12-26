import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

export interface InstagramConnectionReport {
  connected: boolean;
  apiVersion: string;
  loginRoute: 'facebook-business-resumable' | 'instagram-login-url';
  igUserId?: string;
  username?: string;
  accountName?: string;
  followersCount?: number;
  mediaCount?: number;
  facebookPageId?: string;
  facebookPageName?: string;
  grantedPermissions: string[];
  missingPermissions: string[];
  quotaUsage?: number;
  quotaTotal?: number;
  liveModeAuthorized: boolean;
  checkedAt: string;
  error?: string;
}

const REQUIRED_FB_PERMS = [
  'instagram_basic',
  'instagram_content_publish',
  'pages_show_list',
];

export function getConnectionFilePath(baseDir = path.resolve(process.cwd(), 'automation')): string {
  return path.join(baseDir, 'ig-connection.json');
}

export async function readSavedConnectionReport(
  baseDir = path.resolve(process.cwd(), 'automation'),
): Promise<InstagramConnectionReport | null> {
  const fp = getConnectionFilePath(baseDir);
  if (!existsSync(fp)) return null;
  try {
    return JSON.parse(await readFile(fp, 'utf-8')) as InstagramConnectionReport;
  } catch {
    return null;
  }
}

/**
 * Verifies the official Meta Graph API connection for @fotoaprendizaje using ONLY
 * secure environment credentials (INSTAGRAM_ACCESS_TOKEN, optional INSTAGRAM_IG_USER_ID).
 * Auto-discovers the linked Instagram Business/Creator Account ID via Facebook Pages
 * when using Route A (Facebook Login for Business), checks required scopes and 24h Reels quota,
 * and saves ONLY non-secret status metadata to automation/ig-connection.json.
 */
export async function verifyInstagramConnection(
  options: { targetHandle?: string; baseDir?: string } = {},
): Promise<InstagramConnectionReport> {
  const apiVersion = process.env.META_GRAPH_API_VERSION || 'v27.0';
  const accessToken = process.env.INSTAGRAM_ACCESS_TOKEN;
  const envIgUserId = process.env.INSTAGRAM_IG_USER_ID;
  const targetHandle = (options.targetHandle ?? '@fotoaprendizaje').replace(/^@/, '').toLowerCase();
  const liveModeAuthorized = process.env.INSTAGRAM_PUBLISH_MODE === 'live';
  const baseDir = options.baseDir ?? path.resolve(process.cwd(), 'automation');
  const checkedAt = new Date().toISOString();

  if (!accessToken) {
    return {
      connected: false,
      apiVersion,
      loginRoute: 'facebook-business-resumable',
      grantedPermissions: [],
      missingPermissions: [...REQUIRED_FB_PERMS, 'instagram_manage_insights'],
      liveModeAuthorized,
      checkedAt,
      error:
        'Falta la variable segura INSTAGRAM_ACCESS_TOKEN. Guarda tu token oficial de Meta mediante la tarjeta segura de credenciales para verificar @fotoaprendizaje.',
    };
  }

  const authHeaders = {
    Authorization: `Bearer ${accessToken}`,
  };

  try {
    // 1. Inspect granted permissions via Facebook Graph API
    let grantedPermissions: string[] = [];
    let loginRoute: 'facebook-business-resumable' | 'instagram-login-url' =
      'facebook-business-resumable';

    const permRes = await fetch(
      `https://graph.facebook.com/${apiVersion}/me/permissions`,
      { headers: authHeaders },
    );
    if (permRes.ok) {
      const permJson = (await permRes.json()) as {
        data?: Array<{ permission: string; status: string }>;
      };
      grantedPermissions = (permJson.data ?? [])
        .filter((p) => p.status === 'granted')
        .map((p) => p.permission);
    }

    // 2. Auto-discover Instagram Business Account linked to user's Facebook Pages (Route A)
    let igUserId = envIgUserId;
    let username: string | undefined;
    let accountName: string | undefined;
    let followersCount: number | undefined;
    let mediaCount: number | undefined;
    let facebookPageId: string | undefined;
    let facebookPageName: string | undefined;

    const pagesRes = await fetch(
      `https://graph.facebook.com/${apiVersion}/me/accounts?fields=id,name,instagram_business_account{id,username,name,followers_count,media_count}`,
      { headers: authHeaders },
    );

    if (pagesRes.ok) {
      const pagesJson = (await pagesRes.json()) as {
        data?: Array<{
          id: string;
          name: string;
          instagram_business_account?: {
            id: string;
            username?: string;
            name?: string;
            followers_count?: number;
            media_count?: number;
          };
        }>;
      };
      const candidates = (pagesJson.data ?? []).filter((p) => p.instagram_business_account?.id);
      const exactMatch = candidates.find(
        (p) => p.instagram_business_account?.username?.toLowerCase() === targetHandle,
      );
      const chosen = exactMatch ?? candidates[0];
      if (chosen?.instagram_business_account) {
        igUserId = chosen.instagram_business_account.id;
        username = chosen.instagram_business_account.username;
        accountName = chosen.instagram_business_account.name;
        followersCount = chosen.instagram_business_account.followers_count;
        mediaCount = chosen.instagram_business_account.media_count;
        facebookPageId = chosen.id;
        facebookPageName = chosen.name;
      }
    } else {
      // Fallback: test Route B (Instagram Login via graph.instagram.com/me)
      const igMeRes = await fetch(
        `https://graph.instagram.com/${apiVersion}/me?fields=id,user_id,username,name,followers_count,media_count`,
        { headers: authHeaders },
      );
      if (igMeRes.ok) {
        loginRoute = 'instagram-login-url';
        const igMe = (await igMeRes.json()) as {
          id?: string;
          user_id?: string;
          username?: string;
          name?: string;
          followers_count?: number;
          media_count?: number;
        };
        igUserId = igMe.user_id ?? igMe.id ?? envIgUserId;
        username = igMe.username;
        accountName = igMe.name;
        followersCount = igMe.followers_count;
        mediaCount = igMe.media_count;
      } else {
        const errText = await pagesRes.text();
        throw new Error(
          `Meta Graph API rechazó el token (${pagesRes.status}). Verifica que sea un User/Page Access Token válido: ${errText.slice(0, 220)}`,
        );
      }
    }

    if (!igUserId) {
      throw new Error(
        `No se encontró una cuenta profesional de Instagram (@${targetHandle}) vinculada a tus Páginas de Facebook. Verifica en Meta Business Suite que @${targetHandle} sea cuenta Profesional (Empresa/Creador) y esté conectada a tu Página.`,
      );
    }

    // 3. Query 24h rolling Reels publishing quota
    const host =
      loginRoute === 'instagram-login-url'
        ? 'https://graph.instagram.com'
        : 'https://graph.facebook.com';
    let quotaUsage: number | undefined;
    let quotaTotal: number | undefined;
    const quotaRes = await fetch(
      `${host}/${apiVersion}/${igUserId}/content_publishing_limit?fields=quota_usage,config`,
      { headers: authHeaders },
    );
    if (quotaRes.ok) {
      const qJson = (await quotaRes.json()) as {
        data?: Array<{ quota_usage?: number; config?: { quota_total?: number } }>;
      };
      quotaUsage = qJson.data?.[0]?.quota_usage ?? 0;
      quotaTotal = qJson.data?.[0]?.config?.quota_total ?? 50;
    }

    const missingPermissions =
      loginRoute === 'facebook-business-resumable'
        ? REQUIRED_FB_PERMS.filter((p) => !grantedPermissions.includes(p))
        : [];

    const report: InstagramConnectionReport = {
      connected: true,
      apiVersion,
      loginRoute,
      igUserId,
      username: username ? `@${username.replace(/^@/, '')}` : undefined,
      accountName,
      followersCount,
      mediaCount,
      facebookPageId,
      facebookPageName,
      grantedPermissions,
      missingPermissions,
      quotaUsage,
      quotaTotal,
      liveModeAuthorized,
      checkedAt,
    };

    // Persist ONLY non-secret metadata (never store accessToken)
    await mkdir(baseDir, { recursive: true });
    await writeFile(getConnectionFilePath(baseDir), JSON.stringify(report, null, 2), 'utf-8');
    return report;
  } catch (err) {
    return {
      connected: false,
      apiVersion,
      loginRoute: 'facebook-business-resumable',
      grantedPermissions: [],
      missingPermissions: [...REQUIRED_FB_PERMS],
      liveModeAuthorized,
      checkedAt,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
