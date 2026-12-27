import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  AnalyticsCollector,
  CommentApprovalService,
  CommentStore,
  CommentSyncService,
  draftContextualReplyLocal,
  IntelligenceStore,
  MetaDirectReplyPublishAdapter,
  MockInstagramAnalyticsAdapter,
  validateReplySafety,
} from '../src/intelligence';
import { createStudioApiServer } from '../src/server/api-server';

const tempDirs: string[] = [];
const openServers: http.Server[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'fa-stage5g-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (openServers.length > 0) {
    const s = openServers.pop()!;
    await new Promise<void>((resolve) => s.close(() => resolve()));
  }
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    if (existsSync(dir)) {
      await rm(dir, { recursive: true, force: true });
    }
  }
});

describe('FotoAprendizaje AI — Etapa 5G (Respuestas Contextualizadas y Aprobación Humana)', () => {
  it('valida seguridad de respuestas bloqueando precios inventados, tono confrontativo y datos privados', () => {
    expect(
      validateReplySafety(
        '¡Hola! Gracias por tu consulta, prueba una apertura f/2.8 para retratos suaves.',
      ).valid,
    ).toBe(true);

    const priceLeak = validateReplySafety('Nuestro curso cuesta US$199 con 50% de descuento solo hoy.');
    expect(priceLeak.valid).toBe(false);
    expect(priceLeak.violations.some((v) => v.includes('precios'))).toBe(true);

    const combative = validateReplySafety('Eres un idiota y te equivocas totalmente con tu comentario.');
    expect(combative.valid).toBe(false);
    expect(combative.violations.some((v) => v.includes('confrontativo'))).toBe(true);

    const privateData = validateReplySafety('Escríbeme a privado@gmail.com o llama al 809-555-1234.');
    expect(privateData.valid).toBe(false);
    expect(privateData.violations.some((v) => v.includes('privada'))).toBe(true);
  });

  it('genera borradores contextualizados para A–I, permite Editar/Aprobar/Rechazar, evita duplicados y respeta Kill Switch', async () => {
    const dir = await makeTempDir();
    const store = new IntelligenceStore(dir);
    const commentStore = new CommentStore(dir);

    await new AnalyticsCollector({
      store,
      adapter: new MockInstagramAnalyticsAdapter(),
    }).syncAnalytics({ force: true });
    await new CommentSyncService({ store, commentStore }).syncComments();

    const approval = new CommentApprovalService({ store, commentStore });
    const draftStats = await approval.draftAllPending();
    expect(draftStats.draftedCount).toBe(9);

    const comments = (await commentStore.load()).items;
    // Check Photoshop question (C) gets specific Gaussian blur guidance & passes safety check
    const photoshopComment = comments.find((c) => c.igCommentId === '17988001000000001')!;
    expect(photoshopComment.suggestedReply).toContain('Desenfoque Gaussiano');
    expect(validateReplySafety(photoshopComment.suggestedReply!).valid).toBe(true);

    // Check Spam (H) recommends NOT replying publicly and blocks approving raw warning text
    const spamComment = comments.find((c) => c.classification.category === 'H')!;
    const spamDraft = draftContextualReplyLocal(spamComment);
    expect(spamDraft.recommendedAction).toBe('ignore_no_reply');
    await expect(approval.approveAndReply(spamComment.igCommentId)).rejects.toThrow(
      /recomendación interna/i,
    );

    // Action #2: Edit reply on Photoshop comment (does not publish yet)
    const editedText =
      '¡Hola @carlos_retratos! En baja frecuencia prueba entre 5 y 8 px según la resolución de tu retrato. ¡Éxitos!';
    const edited = await approval.editDraft(photoshopComment.igCommentId, editedText);
    expect(edited.workflowStatus).toBe('edited');
    expect(edited.alreadyRepliedByAccount).toBe(false);

    // Action #1: Approve and publish reply (mock $0)
    const approved = await approval.approveAndReply(photoshopComment.igCommentId);
    expect(approved.comment.workflowStatus).toBe('replied');
    expect(approved.comment.alreadyRepliedByAccount).toBe(true);
    expect(approved.publishResult.simulated).toBe(true);

    // Duplicate-reply guard MUST block a second approval for the exact same comment!
    await expect(approval.approveAndReply(photoshopComment.igCommentId)).rejects.toThrow(
      /Protección anti-duplicados/,
    );

    // Action #3: Reject spam comment -> zero publication
    const rejected = await approval.rejectDraft(spamComment.igCommentId, 'Spam confirmado');
    expect(rejected.workflowStatus).toBe('ignored_spam');
    expect(rejected.publishedReplyId).toBeUndefined();

    // Kill Switch blocks any further approval/publish immediately
    const praiseComment = comments.find((c) => c.classification.category === 'E')!;
    await store.saveConfig({ killSwitch: true });
    await expect(approval.approveAndReply(praiseComment.igCommentId)).rejects.toThrow(/Kill Switch/);
  });

  it('MetaDirectReplyPublishAdapter envía POST /{commentId}/replies con Bearer header y sin métodos borrar/bloquear', async () => {
    const token = 'IGAA_REPLY_SECRET_TOKEN_777777';
    let capturedUrl = '';
    let capturedMethod = '';
    let capturedAuth = '';
    let capturedBody = '';

    const adapter = new MetaDirectReplyPublishAdapter({
      accessToken: token,
      authHost: 'instagram-login',
      fetchFn: async (url, init) => {
        capturedUrl = url;
        capturedMethod = init?.method ?? '';
        capturedAuth = init?.headers?.Authorization ?? '';
        capturedBody = init?.body ?? '';
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ id: '180999888777' }),
        };
      },
    });

    expect('deleteComment' in adapter).toBe(false);
    expect('blockUser' in adapter).toBe(false);

    const res = await adapter.publishReply({
      igCommentId: '17988001000000002',
      igMediaId: '18054192001000003',
      message: '¡Muchas gracias por tu apoyo en FotoAprendizaje!',
      idempotencyKey: 'abc1234567890abcdef12345',
    });

    expect(res.publishedReplyId).toBe('180999888777');
    expect(res.simulated).toBe(false);
    expect(capturedMethod).toBe('POST');
    expect(capturedUrl).toBe('https://graph.instagram.com/v27.0/17988001000000002/replies');
    expect(capturedUrl).not.toContain(token);
    expect(capturedAuth).toBe(`Bearer ${token}`);
    expect(JSON.parse(capturedBody)).toEqual({
      message: '¡Muchas gracias por tu apoyo en FotoAprendizaje!',
    });
  });

  it('expone endpoints HTTP /draft-all, /:id/edit, /:id/approve y /:id/reject', async () => {
    const dir = await makeTempDir();
    const server = createStudioApiServer({ intelligenceDataDir: dir });
    openServers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const baseUrl = `http://127.0.0.1:${port}`;

    await fetch(`${baseUrl}/api/intelligence/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ force: true }),
    });
    await fetch(`${baseUrl}/api/intelligence/comments/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    const draftRes = await fetch(`${baseUrl}/api/intelligence/comments/draft-all`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(draftRes.status).toBe(200);
    const draftJson = (await draftRes.json()) as { draftedCount: number };
    expect(draftJson.draftedCount).toBe(9);

    const editRes = await fetch(`${baseUrl}/api/intelligence/comments/17988001000000002/edit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: '¡Muchas gracias @mariela_rd! Qué alegría saber que el truco de retoque natural te sirvió.',
      }),
    });
    expect(editRes.status).toBe(200);

    const approveRes = await fetch(
      `${baseUrl}/api/intelligence/comments/17988001000000002/approve`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      },
    );
    expect(approveRes.status).toBe(200);
    const approveJson = (await approveRes.json()) as {
      publishResult: { publishedReplyId: string };
    };
    expect(approveJson.publishResult.publishedReplyId).toContain('mock-reply-');

    const rejectRes = await fetch(
      `${baseUrl}/api/intelligence/comments/17988001000000003/reject`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Spam' }),
      },
    );
    expect(rejectRes.status).toBe(200);
  });
});
