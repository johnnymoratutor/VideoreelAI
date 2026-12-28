import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import {
  type YouTubeAdapterMode,
  type YouTubeMetadataSpec,
  type YouTubePrivacyStatus,
  type YouTubeProcessingStatus,
} from '../schema/youtube.schema';
import {
  sanitizeYouTubeSecrets,
  type YouTubeFetchLike,
  YouTubeOAuthTokenManager,
} from './oauth-client';

export interface YouTubeUploadRequest {
  mp4Path?: string;
  fallbackVideoUrl?: string;
  metadata: YouTubeMetadataSpec;
  privacyStatus: YouTubePrivacyStatus;
  scheduledPublishAt?: string;
  isShort: boolean;
  ytIdempotencyKey: string;
}

export interface YouTubeUploadResponse {
  youtubeVideoId: string;
  youtubeUrl: string;
  privacyStatus: YouTubePrivacyStatus;
  processingStatus: YouTubeProcessingStatus;
  channelId?: string;
  uploadedAt: string;
  simulated: boolean;
  bytesUploaded: number;
}

export interface YouTubeProcessingCheckResult {
  youtubeVideoId: string;
  processingStatus: YouTubeProcessingStatus;
  uploadStatus?: string;
  privacyStatus?: YouTubePrivacyStatus;
  failureReason?: string;
}

export interface YouTubeVideoStatsResult {
  youtubeVideoId: string;
  privacyStatus?: YouTubePrivacyStatus;
  processingStatus: YouTubeProcessingStatus;
  views: number;
  likes: number;
  comments: number;
  subscribersGained: number | null;
  estimatedMinutesWatched: number | null;
  averageViewDurationSec: number | null;
  averageViewPercentage: number | null;
  unavailableMetrics: string[];
}

export interface YouTubeChannelInfo {
  channelId: string;
  title: string;
  customUrl?: string;
  subscriberCount: number | null;
  viewCount: number | null;
  videoCount: number | null;
  simulated: boolean;
}

/**
 * Non-destructive YouTube platform adapter interface (ZERO delete methods).
 */
export interface YouTubePlatformAdapter {
  readonly mode: YouTubeAdapterMode;
  uploadVideo(req: YouTubeUploadRequest): Promise<YouTubeUploadResponse>;
  checkProcessingStatus(videoId: string): Promise<YouTubeProcessingCheckResult>;
  fetchVideosStatistics(videoIds: string[]): Promise<YouTubeVideoStatsResult[]>;
  fetchChannelInfo(): Promise<YouTubeChannelInfo>;
}

export function buildYouTubeVideoUrl(videoId: string, isShort: boolean): string {
  return isShort
    ? `https://www.youtube.com/shorts/${videoId}`
    : `https://www.youtube.com/watch?v=${videoId}`;
}

/**
 * Deterministic US$0 mock adapter for full safe testing of Stage 6 before connecting OAuth.
 */
export class MockYouTubeAdapter implements YouTubePlatformAdapter {
  public readonly mode = 'mock' as const;

  public async uploadVideo(req: YouTubeUploadRequest): Promise<YouTubeUploadResponse> {
    const hash = createHash('sha256').update(req.ytIdempotencyKey).digest('hex').slice(0, 9);
    const youtubeVideoId = `ytmock_${hash}`;
    let bytesUploaded = 0;
    if (req.mp4Path && existsSync(req.mp4Path)) {
      bytesUploaded = (await stat(req.mp4Path)).size;
    }
    return {
      youtubeVideoId,
      youtubeUrl: buildYouTubeVideoUrl(youtubeVideoId, req.isShort),
      privacyStatus: req.privacyStatus,
      processingStatus: 'succeeded',
      channelId: 'UC_MOCK_FOTOAPRENDIZAJE',
      uploadedAt: new Date().toISOString(),
      simulated: true,
      bytesUploaded,
    };
  }

  public async checkProcessingStatus(videoId: string): Promise<YouTubeProcessingCheckResult> {
    return {
      youtubeVideoId: videoId,
      processingStatus: 'succeeded',
      uploadStatus: 'processed',
    };
  }

  public async fetchVideosStatistics(videoIds: string[]): Promise<YouTubeVideoStatsResult[]> {
    return videoIds.map((id, idx) => ({
      youtubeVideoId: id,
      processingStatus: 'succeeded',
      views: 620 + idx * 185,
      likes: 42 + idx * 14,
      comments: 4 + idx * 2,
      subscribersGained: 5 + idx * 2,
      estimatedMinutesWatched: Number(((620 + idx * 185) * 0.58).toFixed(1)),
      averageViewDurationSec: 34.5,
      averageViewPercentage: 74.2,
      unavailableMetrics: [],
    }));
  }

  public async fetchChannelInfo(): Promise<YouTubeChannelInfo> {
    return {
      channelId: 'UC_MOCK_FOTOAPRENDIZAJE',
      title: 'FotoAprendizaje (Simulado US$0)',
      customUrl: '@fotoaprendizaje',
      subscriberCount: null,
      viewCount: null,
      videoCount: null,
      simulated: true,
    };
  }
}

export interface OfficialYouTubeAdapterOptions {
  tokenManager?: YouTubeOAuthTokenManager;
  fetchFn?: YouTubeFetchLike;
}

function mapProcessingStatus(raw?: string, uploadStatus?: string): YouTubeProcessingStatus {
  if (raw === 'succeeded' || uploadStatus === 'processed') return 'succeeded';
  if (raw === 'processing' || uploadStatus === 'uploaded') return 'processing';
  if (raw === 'failed' || uploadStatus === 'failed' || uploadStatus === 'rejected') return 'failed';
  if (raw === 'terminated') return 'terminated';
  return 'unknown';
}

/**
 * Official YouTube Data API v3 adapter using OAuth 2.0 Bearer auth and Google Resumable Upload.
 * - Uses official videos.insert (dedicated 100 uploads/day bucket)
 * - Uses official videos.list (1 quota unit per batch of up to 50 videos)
 * - Optionally queries YouTube Analytics API v2 when yt-analytics.readonly scope is granted
 * - Exposes ZERO delete/destructive operations
 */
export class OfficialYouTubeDataApiAdapter implements YouTubePlatformAdapter {
  public readonly mode = 'youtube-api' as const;
  private readonly tokenManager: YouTubeOAuthTokenManager;
  private readonly fetchFn: YouTubeFetchLike;

  constructor(options: OfficialYouTubeAdapterOptions = {}) {
    this.tokenManager = options.tokenManager ?? new YouTubeOAuthTokenManager();
    this.fetchFn = options.fetchFn ?? (fetch as unknown as YouTubeFetchLike);
  }

  private async resolveVideoBytes(req: YouTubeUploadRequest): Promise<Buffer> {
    if (req.mp4Path && existsSync(req.mp4Path)) {
      return readFile(req.mp4Path);
    }
    if (req.fallbackVideoUrl) {
      const res = await this.fetchFn(req.fallbackVideoUrl, { method: 'GET' });
      if (!res.ok) {
        throw new Error(`No se pudo descargar MP4 desde fallbackVideoUrl (HTTP ${res.status}).`);
      }
      // Standard fetch Response has arrayBuffer(); fall back safely for custom mock fetchFn
      const fullRes = res as unknown as { arrayBuffer?: () => Promise<ArrayBuffer>; text(): Promise<string> };
      if (typeof fullRes.arrayBuffer === 'function') {
        return Buffer.from(await fullRes.arrayBuffer());
      }
      return Buffer.from(await res.text(), 'utf-8');
    }
    throw new Error('No existe archivo MP4 local ni fallbackVideoUrl disponible para subir a YouTube.');
  }

  public async uploadVideo(req: YouTubeUploadRequest): Promise<YouTubeUploadResponse> {
    const accessToken = await this.tokenManager.getAccessToken();
    const videoBytes = await this.resolveVideoBytes(req);

    // YouTube requires privacyStatus="private" whenever publishAt is specified
    const effectivePrivacy: YouTubePrivacyStatus = req.scheduledPublishAt
      ? 'private'
      : req.privacyStatus;

    const metadataBody = {
      snippet: {
        title: req.metadata.title,
        description: req.metadata.description,
        tags: req.metadata.tags,
        categoryId: req.metadata.categoryId,
        defaultLanguage: req.metadata.defaultLanguage,
        defaultAudioLanguage: req.metadata.defaultAudioLanguage,
      },
      status: {
        privacyStatus: effectivePrivacy,
        selfDeclaredMadeForKids: req.metadata.selfDeclaredMadeForKids,
        ...(req.scheduledPublishAt ? { publishAt: req.scheduledPublishAt } : {}),
      },
    };

    const notify = req.metadata.notifySubscribers ? 'true' : 'false';
    const initUrl = `https://youtube.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status&notifySubscribers=${notify}`;

    // Step 1: Initiate Google Resumable Upload session
    const initRes = await this.fetchFn(initUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Length': String(videoBytes.byteLength),
        'X-Upload-Content-Type': 'video/mp4',
      },
      body: JSON.stringify(metadataBody),
    });

    if (!initRes.ok) {
      const errTxt = await initRes.text();
      throw new Error(
        `YouTube videos.insert (inicio resumible) falló HTTP ${initRes.status}: ${sanitizeYouTubeSecrets(errTxt.slice(0, 260))}`,
      );
    }

    const uploadSessionUrl = initRes.headers?.get('location') ?? initRes.headers?.get('Location');
    if (!uploadSessionUrl) {
      throw new Error('YouTube Resumable Upload no devolvió cabecera Location para subir los bytes.');
    }

    // Step 2: Upload MP4 binary payload directly to resumable session URL
    const putRes = await this.fetchFn(uploadSessionUrl, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'video/mp4',
        'Content-Length': String(videoBytes.byteLength),
      },
      body: videoBytes,
    });

    const putText = await putRes.text();
    if (!putRes.ok) {
      throw new Error(
        `YouTube videos.insert (carga MP4) falló HTTP ${putRes.status}: ${sanitizeYouTubeSecrets(putText.slice(0, 260))}`,
      );
    }

    const uploaded = JSON.parse(putText) as {
      id?: string;
      snippet?: { channelId?: string };
      status?: { privacyStatus?: YouTubePrivacyStatus; uploadStatus?: string };
    };
    if (!uploaded.id) {
      throw new Error('YouTube videos.insert completó sin devolver video id.');
    }

    return {
      youtubeVideoId: uploaded.id,
      youtubeUrl: buildYouTubeVideoUrl(uploaded.id, req.isShort),
      privacyStatus: uploaded.status?.privacyStatus ?? effectivePrivacy,
      processingStatus: mapProcessingStatus(undefined, uploaded.status?.uploadStatus ?? 'uploaded'),
      channelId: uploaded.snippet?.channelId,
      uploadedAt: new Date().toISOString(),
      simulated: false,
      bytesUploaded: videoBytes.byteLength,
    };
  }

  public async checkProcessingStatus(videoId: string): Promise<YouTubeProcessingCheckResult> {
    const accessToken = await this.tokenManager.getAccessToken();
    const url = `https://youtube.googleapis.com/youtube/v3/videos?part=status,processingDetails&id=${encodeURIComponent(videoId)}`;
    const res = await this.fetchFn(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(
        `YouTube videos.list (processingDetails) falló HTTP ${res.status}: ${sanitizeYouTubeSecrets(text.slice(0, 220))}`,
      );
    }

    const parsed = JSON.parse(text) as {
      items?: Array<{
        status?: {
          uploadStatus?: string;
          privacyStatus?: YouTubePrivacyStatus;
          failureReason?: string;
          rejectionReason?: string;
        };
        processingDetails?: {
          processingStatus?: string;
          processingFailureReason?: string;
        };
      }>;
    };

    const item = parsed.items?.[0];
    if (!item) {
      return {
        youtubeVideoId: videoId,
        processingStatus: 'unknown',
        failureReason: 'Video aún no visible en videos.list',
      };
    }

    return {
      youtubeVideoId: videoId,
      processingStatus: mapProcessingStatus(
        item.processingDetails?.processingStatus,
        item.status?.uploadStatus,
      ),
      uploadStatus: item.status?.uploadStatus,
      privacyStatus: item.status?.privacyStatus,
      failureReason:
        item.processingDetails?.processingFailureReason ??
        item.status?.failureReason ??
        item.status?.rejectionReason,
    };
  }

  public async fetchVideosStatistics(videoIds: string[]): Promise<YouTubeVideoStatsResult[]> {
    if (videoIds.length === 0) return [];
    const accessToken = await this.tokenManager.getAccessToken();
    const results: YouTubeVideoStatsResult[] = [];

    // Batch in groups of 50 (each batch costs only 1 quota unit)
    for (let i = 0; i < videoIds.length; i += 50) {
      const batch = videoIds.slice(i, i + 50);
      const url = `https://youtube.googleapis.com/youtube/v3/videos?part=statistics,status,processingDetails&id=${encodeURIComponent(batch.join(','))}`;
      const res = await this.fetchFn(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: 'application/json',
        },
      });
      const text = await res.text();
      if (!res.ok) {
        throw new Error(
          `YouTube videos.list (statistics) falló HTTP ${res.status}: ${sanitizeYouTubeSecrets(text.slice(0, 220))}`,
        );
      }
      const parsed = JSON.parse(text) as {
        items?: Array<{
          id?: string;
          status?: { privacyStatus?: YouTubePrivacyStatus; uploadStatus?: string };
          processingDetails?: { processingStatus?: string };
          statistics?: { viewCount?: string; likeCount?: string; commentCount?: string };
        }>;
      };

      for (const item of parsed.items ?? []) {
        if (!item.id) continue;
        results.push({
          youtubeVideoId: item.id,
          privacyStatus: item.status?.privacyStatus,
          processingStatus: mapProcessingStatus(
            item.processingDetails?.processingStatus,
            item.status?.uploadStatus,
          ),
          views: Number(item.statistics?.viewCount ?? 0) || 0,
          likes: Number(item.statistics?.likeCount ?? 0) || 0,
          comments: Number(item.statistics?.commentCount ?? 0) || 0,
          subscribersGained: null,
          estimatedMinutesWatched: null,
          averageViewDurationSec: null,
          averageViewPercentage: null,
          unavailableMetrics: [
            'subscribersGained (requiere YouTube Analytics API v2 yt-analytics.readonly)',
            'estimatedMinutesWatched (requiere YouTube Analytics API v2)',
            'averageViewDurationSec (requiere YouTube Analytics API v2)',
            'averageViewPercentage (requiere YouTube Analytics API v2)',
          ],
        });
      }
    }

    // Attempt optional YouTube Analytics API v2 enrichment (gracefully skipped if scope not granted)
    try {
      const endDate = new Date().toISOString().slice(0, 10);
      const startDate = new Date(Date.now() - 90 * 86400_000).toISOString().slice(0, 10);
      const analyticsUrl =
        `https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE` +
        `&startDate=${startDate}&endDate=${endDate}` +
        `&dimensions=video&metrics=estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained` +
        `&filters=video==${encodeURIComponent(videoIds.slice(0, 50).join(','))}`;
      const aRes = await this.fetchFn(analyticsUrl, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: 'application/json',
        },
      });
      if (aRes.ok) {
        const aJson = JSON.parse(await aRes.text()) as {
          rows?: Array<[string, number, number, number, number]>;
        };
        const byVid = new Map(results.map((r) => [r.youtubeVideoId, r]));
        for (const row of aJson.rows ?? []) {
          const [vid, estMin, avgDur, avgPct, subs] = row;
          const target = byVid.get(vid);
          if (!target) continue;
          target.estimatedMinutesWatched = Number(estMin ?? 0);
          target.averageViewDurationSec = Number(avgDur ?? 0);
          target.averageViewPercentage = Number(avgPct ?? 0);
          target.subscribersGained = Math.round(Number(subs ?? 0));
          target.unavailableMetrics = [];
        }
      }
    } catch {
      // Optional enrichment only; never breaks Data API v3 statistics
    }

    return results;
  }

  public async fetchChannelInfo(): Promise<YouTubeChannelInfo> {
    const accessToken = await this.tokenManager.getAccessToken();
    const url = 'https://youtube.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true';
    const res = await this.fetchFn(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(
        `YouTube channels.list falló HTTP ${res.status}: ${sanitizeYouTubeSecrets(text.slice(0, 220))}`,
      );
    }
    const parsed = JSON.parse(text) as {
      items?: Array<{
        id?: string;
        snippet?: { title?: string; customUrl?: string };
        statistics?: {
          subscriberCount?: string;
          viewCount?: string;
          videoCount?: string;
        };
      }>;
    };
    const ch = parsed.items?.[0];
    if (!ch?.id) {
      throw new Error('No se encontró un canal de YouTube asociado a la cuenta OAuth autorizada.');
    }
    return {
      channelId: ch.id,
      title: ch.snippet?.title ?? 'Canal YouTube',
      customUrl: ch.snippet?.customUrl,
      subscriberCount: ch.statistics?.subscriberCount ? Number(ch.statistics.subscriberCount) : null,
      viewCount: ch.statistics?.viewCount ? Number(ch.statistics.viewCount) : null,
      videoCount: ch.statistics?.videoCount ? Number(ch.statistics.videoCount) : null,
      simulated: false,
    };
  }
}

export function createYouTubeAdapter(mode: YouTubeAdapterMode): YouTubePlatformAdapter {
  return mode === 'youtube-api' ? new OfficialYouTubeDataApiAdapter() : new MockYouTubeAdapter();
}
