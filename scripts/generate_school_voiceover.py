#!/usr/bin/env python3
"""
Generates warm neural Spanish voice-over clips per scene using edge-tts ($0),
extracts real WordBoundary timestamps, aligns all 5 scenes on the exact
TransitionSeries timeline (~35s), and updates storyboard.json with true spoken timings.
"""
import asyncio
import json
import subprocess
from pathlib import Path

import edge_tts

ROOT = Path("/home/antigravity/johnnymoratutor/VideoreelAI")
PROJECT_DIR = ROOT / "projects" / "fotoaprendizaje-escolar-promo"
AUDIO_DIR = PROJECT_DIR / "audio"
STORYBOARD_PATH = PROJECT_DIR / "storyboard.json"

# Warm, natural broadcast-quality Latin American Spanish neural voice
VOICE = "es-MX-DaliaNeural"
RATE = "+8%"
PITCH = "+0Hz"
LEAD_IN_SEC = 0.25
TAIL_PAD_SEC = 0.45


def probe_duration(file_path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(file_path),
        ],
        text=True,
    ).strip()
    return float(out)


async def synth_scene(text: str, out_mp3: Path) -> list[dict]:
    communicate = edge_tts.Communicate(
        text,
        voice=VOICE,
        rate=RATE,
        pitch=PITCH,
        boundary="WordBoundary",
    )
    word_events: list[dict] = []
    with open(out_mp3, "wb") as f:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start_sec = round(chunk["offset"] / 10_000_000 + LEAD_IN_SEC, 3)
                dur_sec = max(0.06, chunk["duration"] / 10_000_000)
                end_sec = round(start_sec + dur_sec, 3)
                word_events.append(
                    {
                        "word": chunk["text"],
                        "startSec": start_sec,
                        "endSec": end_sec,
                    }
                )
    return word_events


async def main() -> None:
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    spec = json.loads(STORYBOARD_PATH.read_text(encoding="utf-8"))
    fps = spec["meta"]["fps"]

    scenes = sorted(spec["scenes"], key=lambda s: s["order"])
    scene_audio_placements: list[tuple[Path, float, str]] = []

    cursor_frames = 0
    end_frame = 0
    for idx, scene in enumerate(scenes):
        is_last = idx == len(scenes) - 1
        out_mp3 = AUDIO_DIR / f"{scene['id']}.mp3"
        text = scene["narration"]["text"]

        print(f"Synthesizing [{scene['order']}/{len(scenes)}] {scene['id']}...")
        word_timestamps = await synth_scene(text, out_mp3)
        spoken_dur = probe_duration(out_mp3)

        # Size each scene tightly to its actual spoken voice-over + natural breathing room
        effective_dur = round(max(5.5, spoken_dur + LEAD_IN_SEC + TAIL_PAD_SEC), 2)
        duration_frames = round(effective_dur * fps)
        trans_frames = 0 if is_last else int(scene["transitionOut"]["durationFrames"])

        start_sec_global = cursor_frames / fps
        scene_audio_placements.append((out_mp3, start_sec_global + LEAD_IN_SEC, scene["id"]))

        scene["durationSec"] = effective_dur
        scene["durationFrames"] = duration_frames
        scene["narration"]["audioPath"] = str(out_mp3)
        scene["narration"]["wordTimestamps"] = word_timestamps

        print(
            f"  spoken={spoken_dur:.2f}s | scene={effective_dur:.2f}s ({duration_frames}f) "
            f"| startGlobal={start_sec_global:.2f}s | words={len(word_timestamps)}"
        )
        end_frame = cursor_frames + duration_frames
        cursor_frames = end_frame - trans_frames

    total_sec = round(end_frame / fps, 2)

    # Assemble single master narration WAV aligned to the exact millisecond of every scene
    narration_master = AUDIO_DIR / "narration-master.wav"
    ffmpeg_cmd = ["ffmpeg", "-y", "-v", "error"]
    for mp3_path, _, _ in scene_audio_placements:
        ffmpeg_cmd.extend(["-i", str(mp3_path)])

    filter_parts = []
    mix_inputs = []
    for i, (_, delay_sec, _) in enumerate(scene_audio_placements):
        delay_ms = int(round(delay_sec * 1000))
        filter_parts.append(
            f"[{i}:a]aformat=sample_rates=48000:channel_layouts=stereo,"
            f"highpass=f=85,equalizer=f=3200:t=q:w=1.2:g=2.2,"
            f"adelay={delay_ms}|{delay_ms}[v{i}]"
        )
        mix_inputs.append(f"[v{i}]")

    filter_complex = (
        ";".join(filter_parts)
        + f";{''.join(mix_inputs)}amix=inputs={len(scene_audio_placements)}:normalize=0,"
        f"apad=whole_dur={total_sec},atrim=0:{total_sec}[out]"
    )

    ffmpeg_cmd.extend(
        [
            "-filter_complex",
            filter_complex,
            "-map",
            "[out]",
            "-ar",
            "48000",
            "-ac",
            "2",
            "-c:a",
            "pcm_s16le",
            str(narration_master),
        ]
    )
    subprocess.run(ffmpeg_cmd, check=True)

    spec["meta"]["totalDurationSec"] = total_sec
    spec["audio"]["narrationMode"] = "imported"
    spec["audio"]["narrationFilePath"] = str(narration_master)
    STORYBOARD_PATH.write_text(json.dumps(spec, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(f"\nMaster narration assembled: {narration_master} ({probe_duration(narration_master):.2f}s)")
    print(f"Updated storyboard total duration: {total_sec:.2f}s ({end_frame} frames)")


if __name__ == "__main__":
    asyncio.run(main())
