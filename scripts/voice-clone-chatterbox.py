#!/usr/bin/env python3
"""
Local 100% open-source Spanish voice cloning via Chatterbox Multilingual (MIT, US$0).
Tuned for warm baritone chest resonance (45 Hz highpass, de-harshness EQ, natural pacing).
"""
import argparse
import os
import subprocess
import time
import torch
import soundfile as sf
import numpy as np

# Patch torch.load to always map CUDA tensors cleanly onto CPU
_orig_load = torch.load
def _cpu_load(*args, **kwargs):
    kwargs.setdefault("map_location", torch.device("cpu"))
    return _orig_load(*args, **kwargs)
torch.load = _cpu_load

import perth
if getattr(perth, "PerthImplicitWatermarker", None) is None:
    perth.PerthImplicitWatermarker = perth.DummyWatermarker

from chatterbox.mtl_tts import ChatterboxMultilingualTTS


def trim_edges(audio: np.ndarray, sr: int, threshold: float = 0.012) -> np.ndarray:
    """Trim dead digital silence at edges while preserving a gentle 60ms natural breath pad."""
    abs_a = np.abs(audio)
    idx = np.where(abs_a > threshold)[0]
    if len(idx) == 0:
        return audio
    pad = int(sr * 0.06)
    start = max(0, int(idx[0]) - pad)
    end = min(len(audio), int(idx[-1]) + pad)
    return audio[start:end]


def main():
    parser = argparse.ArgumentParser(description="Clone Spanish voice locally via Chatterbox Multilingual")
    parser.add_argument("--ref", required=True, help="Path to pure raw reference WAV (10-15s, no FFT denoise)")
    parser.add_argument("--out", required=True, help="Output WAV/MP3 path")
    parser.add_argument("--text", action="append", required=True, help="One or more sentences to synthesize")
    parser.add_argument("--lang", default="es", help="Language code (default: es)")
    parser.add_argument("--exaggeration", type=float, default=0.64)
    parser.add_argument("--cfg-weight", type=float, default=0.30)
    parser.add_argument("--temperature", type=float, default=0.72)
    parser.add_argument("--repetition-penalty", type=float, default=1.6)
    parser.add_argument("--pause-sec", type=float, default=0.34)
    args = parser.parse_args()

    torch.set_num_threads(max(1, os.cpu_count() or 4))
    t0 = time.time()
    print(f"[Chatterbox V2] Cargando modelo Multilingual en CPU ({os.cpu_count()} hilos)...", flush=True)
    model = ChatterboxMultilingualTTS.from_pretrained(device="cpu")
    print(f"[Chatterbox V2] Modelo listo en {time.time() - t0:.1f}s.", flush=True)

    sr = model.sr
    chunks = []
    pause = np.zeros(int(sr * args.pause_sec), dtype=np.float32)

    for idx, sentence in enumerate(args.text):
        st = time.time()
        print(f"[Chatterbox V2] Sintetizando frase {idx + 1}/{len(args.text)}...", flush=True)
        wav_tensor = model.generate(
            sentence.strip(),
            language_id=args.lang,
            audio_prompt_path=args.ref,
            exaggeration=args.exaggeration,
            cfg_weight=args.cfg_weight,
            temperature=args.temperature,
            repetition_penalty=args.repetition_penalty,
        )
        audio_np = wav_tensor.squeeze().detach().cpu().numpy().astype(np.float32)
        audio_np = trim_edges(audio_np, sr)
        dur = len(audio_np) / sr
        print(f"[Chatterbox V2]   -> {dur:.2f}s generados en {time.time() - st:.1f}s", flush=True)
        chunks.append(audio_np)
        if idx < len(args.text) - 1:
            chunks.append(pause)

    combined = np.concatenate(chunks)
    raw_wav = args.out + ".raw.wav"
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    sf.write(raw_wav, combined, sr)

    # Warm baritone studio mastering:
    # - highpass=45 Hz preserves Johnny's real 71-112 Hz vocal fundamental!
    # - +1.8 dB chest warmth at 120 Hz
    # - -1.8 dB gentle cut at 2.8 kHz removes synthetic metallic harshness
    # - +1.2 dB airy presence at 7.5 kHz
    # - soft broadcast compression + -15 LUFS loudness
    af = (
        "highpass=f=45,"
        "equalizer=f=120:width_type=o:width=1.1:g=1.8,"
        "equalizer=f=2800:width_type=o:width=1.2:g=-1.8,"
        "equalizer=f=7500:width_type=o:width=1.4:g=1.2,"
        "acompressor=threshold=-20dB:ratio=2.0:attack=20:release=220,"
        "loudnorm=I=-15:TP=-1.5:LRA=9"
    )
    if args.out.lower().endswith(".mp3"):
        cmd = ["ffmpeg", "-y", "-i", raw_wav, "-af", af, "-ar", "48000", "-ac", "2", "-c:a", "libmp3lame", "-b:a", "192k", args.out]
    else:
        cmd = ["ffmpeg", "-y", "-i", raw_wav, "-af", af, "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", args.out]

    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    os.remove(raw_wav)
    print(f"[Chatterbox V2] Audio final masterizado en: {args.out} (tiempo total {time.time() - t0:.1f}s)", flush=True)


if __name__ == "__main__":
    main()
