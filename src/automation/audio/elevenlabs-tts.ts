import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export interface ElevenLabsVoiceProfile {
  voiceName: string;
  voiceId: string;
  modelId: string;
  voiceSettings: {
    stability: number;
    similarity_boost: number;
    style?: number;
    use_speaker_boost?: boolean;
  };
  outputFormat: string;
}

export interface ElevenLabsWordTiming {
  word: string;
  startSec: number;
  endSec: number;
}

export interface ElevenLabsTTSResult {
  mp3Path: string;
  alignmentPath: string;
  voiceId: string;
  modelId: string;
  characterCount: number;
  durationSec: number;
  words: ElevenLabsWordTiming[];
}

export function loadDefaultElevenLabsProfile(): ElevenLabsVoiceProfile {
  const profilePath = path.resolve('automation', 'voice', 'elevenlabs-voice.json');
  if (!existsSync(profilePath)) {
    throw new Error(`No existe el perfil de voz ElevenLabs: ${profilePath}`);
  }
  return JSON.parse(readFileSync(profilePath, 'utf-8')) as ElevenLabsVoiceProfile;
}

function buildWordsFromCharAlignment(
  chars: string[],
  starts: number[],
  ends: number[],
): ElevenLabsWordTiming[] {
  const words: ElevenLabsWordTiming[] = [];
  let buf = '';
  let wStart = -1;
  let wEnd = -1;

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i] ?? '';
    const st = starts[i] ?? 0;
    const en = ends[i] ?? st;
    if (/\s/.test(ch)) {
      if (buf.length > 0) {
        words.push({ word: buf, startSec: Number(wStart.toFixed(3)), endSec: Number(wEnd.toFixed(3)) });
        buf = '';
        wStart = -1;
        wEnd = -1;
      }
    } else {
      if (wStart < 0) wStart = st;
      wEnd = en;
      buf += ch;
    }
  }
  if (buf.length > 0) {
    words.push({ word: buf, startSec: Number(wStart.toFixed(3)), endSec: Number(wEnd.toFixed(3)) });
  }
  return words;
}

/**
 * Generates Spanish narration with Johnny Mora's official ElevenLabs IVC voice
 * via /with-timestamps using the xi-api-key header (ELEVENLABS_VOICE_KEY).
 * Never logs or exposes API keys.
 */
export async function generateElevenLabsNarration(options: {
  text: string;
  outMp3Path: string;
  outAlignmentPath: string;
  profile?: ElevenLabsVoiceProfile;
}): Promise<ElevenLabsTTSResult> {
  const apiKey = process.env.ELEVENLABS_VOICE_KEY;
  if (!apiKey) {
    throw new Error('Falta la variable segura ELEVENLABS_VOICE_KEY.');
  }

  const profile = options.profile ?? loadDefaultElevenLabsProfile();
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${profile.voiceId}/with-timestamps?output_format=${encodeURIComponent(profile.outputFormat)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      text: options.text.trim(),
      model_id: profile.modelId,
      voice_settings: profile.voiceSettings,
    }),
  });

  if (!res.ok) {
    const errTxt = await res.text();
    throw new Error(`ElevenLabs TTS devolvió HTTP ${res.status}: ${errTxt.slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    audio_base64?: string;
    alignment?: {
      characters?: string[];
      character_start_times_seconds?: number[];
      character_end_times_seconds?: number[];
    };
  };

  if (!data.audio_base64) {
    throw new Error('ElevenLabs no devolvió audio_base64 en la respuesta.');
  }

  mkdirSync(path.dirname(path.resolve(options.outMp3Path)), { recursive: true });
  mkdirSync(path.dirname(path.resolve(options.outAlignmentPath)), { recursive: true });

  writeFileSync(options.outMp3Path, Buffer.from(data.audio_base64, 'base64'));

  const chars = data.alignment?.characters ?? [];
  const starts = data.alignment?.character_start_times_seconds ?? [];
  const ends = data.alignment?.character_end_times_seconds ?? [];
  const words = buildWordsFromCharAlignment(chars, starts, ends);
  const durationSec = Number((ends[ends.length - 1] ?? 0).toFixed(3));

  writeFileSync(
    options.outAlignmentPath,
    JSON.stringify(
      {
        voiceId: profile.voiceId,
        modelId: profile.modelId,
        durationSec,
        characterCount: options.text.trim().length,
        words,
      },
      null,
      2,
    ) + '\n',
    'utf-8',
  );

  return {
    mp3Path: options.outMp3Path,
    alignmentPath: options.outAlignmentPath,
    voiceId: profile.voiceId,
    modelId: profile.modelId,
    characterCount: options.text.trim().length,
    durationSec,
    words,
  };
}
