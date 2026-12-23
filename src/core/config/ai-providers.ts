export type ExecutionMode = 'local' | 'google';

export interface GoogleEcosystemConfig {
  mode: ExecutionMode;
  allowPaidApis: boolean;
  providers: {
    script: 'local-mock' | 'google-gemini';
    image: 'local-procedural' | 'google-imagen';
    video: 'local-procedural' | 'google-veo';
    tts: 'local-silent' | 'google-cloud-tts';
  };
  models: {
    geminiScript: string;
    imagen: string;
    veo: string;
    cloudTtsVoice: string;
    cloudTtsLanguage: string;
  };
}

/**
 * Resolves AI provider configuration with strict zero-cost guardrails.
 * Paid Google AI providers remain disabled unless both MOTION_AI_MODE=google
 * AND MOTION_AI_ALLOW_PAID_APIS=true are explicitly configured.
 */
export function resolveAiProviderConfig(
  env: NodeJS.ProcessEnv = process.env,
): GoogleEcosystemConfig {
  const requestedMode: ExecutionMode = env.MOTION_AI_MODE === 'google' ? 'google' : 'local';
  const allowPaidApis = env.MOTION_AI_ALLOW_PAID_APIS === 'true';
  const enableGoogle = requestedMode === 'google' && allowPaidApis;

  return {
    mode: enableGoogle ? 'google' : 'local',
    allowPaidApis,
    providers: {
      script: enableGoogle ? 'google-gemini' : 'local-mock',
      image: enableGoogle ? 'google-imagen' : 'local-procedural',
      video: enableGoogle ? 'google-veo' : 'local-procedural',
      tts: enableGoogle ? 'google-cloud-tts' : 'local-silent',
    },
    models: {
      geminiScript: env.GOOGLE_AI_SCRIPT_MODEL || 'gemini-2.5-flash',
      imagen: env.GOOGLE_AI_IMAGE_MODEL || 'imagen-3.0-generate-002',
      veo: env.GOOGLE_AI_VIDEO_MODEL || 'veo-2.0-generate-001',
      cloudTtsVoice: env.GOOGLE_CLOUD_TTS_VOICE || 'es-US-Neural2-B',
      cloudTtsLanguage: env.GOOGLE_CLOUD_TTS_LANGUAGE || 'es-US',
    },
  };
}

export function assertPaidApiAuthorized(config: GoogleEcosystemConfig, providerName: string): void {
  if (!config.allowPaidApis || config.mode !== 'google') {
    throw new Error(
      `Blocked external call to "${providerName}": paid APIs are disabled (mode=${config.mode}, allowPaidApis=${config.allowPaidApis}).`,
    );
  }
}
