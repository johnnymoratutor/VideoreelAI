#!/usr/bin/env python3
"""
Local 100% open-source Spanish voice cloning via F5-TTS Spanish (jpgallegoar/F5-Spanish, Flow Matching + Vocos, US$0).
Preserves native Caribbean/Latin American Spanish cadence and deep baritone chest warmth (70-115 Hz).
"""
import argparse
import os
import subprocess
import time
import numpy as np
import soundfile as sf
import torch
from huggingface_hub import hf_hub_download
from f5_tts.api import F5TTS


def trim_edges(audio: np.ndarray, sr: int, threshold: float = 0.010) -> np.ndarray:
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
    parser = argparse.ArgumentParser(description="Clone Spanish voice locally via F5-TTS Spanish")
    parser.add_argument("--ref", required=True, help="Path to clean complete-sentence reference WAV (8-12s)")
    parser.add_argument("--ref-text", required=True, help="Exact word-for-word transcript of the reference WAV")
    parser.add_argument("--out", required=True, help="Output WAV/MP3 path")
    parser.add_argument("--text", action="append", required=True, help="One or more sentences to synthesize")
    parser.add_argument("--nfe-step", type=int, default=32, help="Flow matching steps (default: 32)")
    parser.add_argument("--cfg-strength", type=float, default=2.0, help="Classifier-free guidance strength")
    parser.add_argument("--speed", type=float, default=0.98, help="Speech speed factor (default: 0.98)")
    parser.add_argument("--pause-sec", type=float, default=0.34, help="Pause between sentences in seconds")
    parser.add_argument("--seed", type=int, default=42, help="Random seed for reproducibility")
    parser.add_argument("--ckpt-file", default="model_1250000.safetensors", help="Checkpoint file in jpgallegoar/F5-Spanish")
    args = parser.parse_args()

    torch.set_num_threads(max(1, os.cpu_count() or 4))
    t0 = time.time()
    print(f"[F5-Spanish] Descargando/verificando checkpoint {args.ckpt_file} y vocab.txt...", flush=True)
    ckpt_path = hf_hub_download(repo_id="jpgallegoar/F5-Spanish", filename=args.ckpt_file)
    vocab_path = hf_hub_download(repo_id="jpgallegoar/F5-Spanish", filename="vocab.txt")

    print(f"[F5-Spanish] Cargando F5TTS_Base + Vocos en CPU ({os.cpu_count()} hilos)...", flush=True)
    model = F5TTS(
        model="F5TTS_Base",
        ckpt_file=ckpt_path,
        vocab_file=vocab_path,
        device="cpu",
    )
    print(f"[F5-Spanish] Modelo listo en {time.time() - t0:.1f}s.", flush=True)

    chunks = []
    sr = 24000
    for idx, sentence in enumerate(args.text):
        st = time.time()
        print(f"[F5-Spanish] Sintetizando frase {idx + 1}/{len(args.text)}...", flush=True)
        wav, sample_rate, _ = model.infer(
            ref_file=args.ref,
            ref_text=args.ref_text.strip(),
            gen_text=sentence.strip(),
            nfe_step=args.nfe_step,
            cfg_strength=args.cfg_strength,
            speed=args.speed,
            cross_fade_duration=0.18,
            remove_silence=False,
            seed=args.seed + idx,
        )
        sr = sample_rate
        audio_np = np.asarray(wav, dtype=np.float32).squeeze()
        audio_np = trim_edges(audio_np, sr)
        dur = len(audio_np) / sr
        print(f"[F5-Spanish]   -> {dur:.2f}s generados en {time.time() - st:.1f}s", flush=True)
        chunks.append(audio_np)
        if idx < len(args.text) - 1:
            chunks.append(np.zeros(int(sr * args.pause_sec), dtype=np.float32))

    combined = np.concatenate(chunks)
    raw_wav = args.out + ".raw.wav"
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    sf.write(raw_wav, combined, sr)

    # Natural baritone broadcast mastering calibrated to Johnny's real acoustic curve:
    # (Vocos already preserves real 70-115 Hz chest warmth, so keep low EQ gentle and restore natural air ~6 kHz)
    af = (
        "highpass=f=45,"
        "equalizer=f=120:width_type=o:width=1.2:g=0.5,"
        "equalizer=f=2800:width_type=o:width=1.2:g=-1.0,"
        "equalizer=f=6500:width_type=o:width=1.5:g=1.4,"
        "acompressor=threshold=-20dB:ratio=1.8:attack=25:release=250,"
        "loudnorm=I=-15:TP=-1.5:LRA=9"
    )
    if args.out.lower().endswith(".mp3"):
        cmd = ["ffmpeg", "-y", "-i", raw_wav, "-af", af, "-ar", "48000", "-ac", "2", "-c:a", "libmp3lame", "-b:a", "192k", args.out]
    else:
        cmd = ["ffmpeg", "-y", "-i", raw_wav, "-af", af, "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", args.out]

    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    os.remove(raw_wav)
    print(f"[F5-Spanish] Audio final masterizado en: {args.out} (tiempo total {time.time() - t0:.1f}s)", flush=True)


if __name__ == "__main__":
    main()
