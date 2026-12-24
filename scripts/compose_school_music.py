#!/usr/bin/env python3
"""
Composes an original, warm, emotional acoustic grand piano + strings + soft celesta
soundtrack (~36s, F major cinematic progression) as a Standard MIDI File, renders it
to 48kHz stereo WAV with FluidSynth + FluidR3_GM.sf2, masters it cleanly with FFmpeg,
and attaches it to projects/fotoaprendizaje-escolar-promo/storyboard.json.
"""
import json
import struct
import subprocess
from pathlib import Path

ROOT = Path("/home/antigravity/johnnymoratutor/VideoreelAI")
PROJECT_DIR = ROOT / "projects" / "fotoaprendizaje-escolar-promo"
AUDIO_DIR = PROJECT_DIR / "audio"
STORYBOARD_PATH = PROJECT_DIR / "storyboard.json"
SOUNDFONT = Path("/usr/share/sounds/sf2/FluidR3_GM.sf2")

TPQN = 480  # Ticks per quarter note
BPM = 82    # Warm emotional tempo (~2.927s per 4/4 bar -> 13 bars ≈ 38s)


def encode_vlq(value: int) -> bytes:
    buf = [value & 0x7F]
    value >>= 7
    while value:
        buf.append((value & 0x7F) | 0x80)
        value >>= 7
    return bytes(reversed(buf))


def build_track(events: list[tuple[int, bytes]]) -> bytes:
    # Sort by tick, keeping control/program changes before note-on at same tick
    events_sorted = sorted(events, key=lambda e: e[0])
    data = bytearray()
    last_tick = 0
    for tick, msg in events_sorted:
        delta = max(0, tick - last_tick)
        data.extend(encode_vlq(delta))
        data.extend(msg)
        last_tick = tick
    # End of track
    data.extend(b"\x00\xFF\x2F\x00")
    return b"MTrk" + struct.pack(">I", len(data)) + bytes(data)


def note_on(ch: int, pitch: int, vel: int) -> bytes:
    return bytes([0x90 | ch, pitch, vel])


def note_off(ch: int, pitch: int) -> bytes:
    return bytes([0x80 | ch, pitch, 0])


def cc(ch: int, controller: int, val: int) -> bytes:
    return bytes([0xB0 | ch, controller, val])


def prog(ch: int, program: int) -> bytes:
    return bytes([0xC0 | ch, program])


def add_note(events: list[tuple[int, bytes]], ch: int, start_beat: float, dur_beats: float, pitch: int, vel: int) -> None:
    t0 = int(round(start_beat * TPQN))
    t1 = int(round((start_beat + dur_beats) * TPQN))
    events.append((t0, note_on(ch, pitch, max(1, min(127, vel)))))
    events.append((t1, note_off(ch, pitch)))


def generate_midi(midi_path: Path) -> None:
    # Track 0: Tempo & time signature
    tempo_us = int(round(60_000_000 / BPM))
    meta_events = [
        (0, b"\xFF\x58\x04\x04\x02\x18\x08"),  # 4/4 time
        (0, b"\xFF\x51\x03" + tempo_us.to_bytes(3, "big")),
    ]

    # Track 1: Acoustic Grand Piano (Ch 0, Program 0)
    piano: list[tuple[int, bytes]] = [
        (0, prog(0, 0)),
        (0, cc(0, 7, 108)),   # Volume
        (0, cc(0, 91, 68)),   # Reverb send
    ]

    # Track 2: Warm Slow Strings Ensemble (Ch 1, Program 49)
    strings: list[tuple[int, bytes]] = [
        (0, prog(1, 49)),
        (0, cc(1, 7, 74)),
        (0, cc(1, 91, 88)),
        (0, cc(1, 10, 56)),   # Slight stereo pan
    ]

    # Track 3: Gentle Celesta / Bell sparkle (Ch 2, Program 8)
    celesta: list[tuple[int, bytes]] = [
        (0, prog(2, 8)),
        (0, cc(2, 7, 62)),
        (0, cc(2, 91, 95)),
        (0, cc(2, 10, 74)),
    ]

    # 13 bars of warm nostalgic F major storytelling progression:
    # Fmaj7 | C/E | Dm9 | Bbmaj7  (x3 cycles + resolving warm Fmaj9 final bar)
    chords = [
        # (bass, lh5, arp_notes, pad_notes, bell_note)
        (53, 60, [65, 69, 72, 76, 72, 69, 65, 69], [65, 69, 72, 76], 81),  # Fmaj7
        (52, 60, [64, 67, 72, 74, 72, 67, 64, 67], [64, 67, 72, 74], 79),  # Cadd9/E
        (50, 57, [62, 65, 69, 72, 74, 72, 69, 65], [62, 65, 69, 72], 77),  # Dm9
        (46, 53, [62, 65, 69, 70, 74, 70, 69, 65], [62, 65, 69, 70], 74),  # Bbmaj7
    ]

    for bar in range(13):
        b0 = bar * 4.0
        # Gentle emotional dynamic arc: intimate start -> warm bloom in middle -> heartfelt resolution
        if bar < 2:
            dyn = 0.78
        elif bar < 8:
            dyn = 0.94
        elif bar < 12:
            dyn = 1.0
        else:
            dyn = 0.75

        if bar == 12:
            # Warm resolving final Fmaj9 chord held peacefully
            piano.append((int(b0 * TPQN), cc(0, 64, 127)))
            for p, v in [(41, 66), (53, 72), (60, 70), (65, 76), (69, 78), (72, 74), (79, 64)]:
                add_note(piano, 0, b0, 3.8, p, int(v * dyn))
            for p in [65, 69, 72, 76]:
                add_note(strings, 1, b0, 3.9, p, 54)
            add_note(celesta, 2, b0 + 0.5, 3.2, 81, 56)
            piano.append((int((b0 + 3.9) * TPQN), cc(0, 64, 0)))
            continue

        bass, lh5, arp, pad, bell = chords[bar % 4]

        # Sustain pedal refreshed cleanly each bar
        piano.append((int(b0 * TPQN), cc(0, 64, 0)))
        piano.append((int((b0 + 0.04) * TPQN), cc(0, 64, 127)))

        # Left-hand warm piano foundation
        add_note(piano, 0, b0, 3.85, bass, int(68 * dyn))
        add_note(piano, 0, b0 + 0.5, 3.3, lh5, int(58 * dyn))

        # Flowing eighth-note emotive arpeggio
        for step, pitch in enumerate(arp):
            vel_shape = 74 if step in (0, 4) else (62 if step in (2, 6) else 52)
            add_note(piano, 0, b0 + step * 0.5, 0.9, pitch, int(vel_shape * dyn))

        # Subtle upper tender melody motif on cycles 2 & 3
        if bar >= 4:
            melody_pitch = bell if bar % 2 == 0 else bell - 2
            add_note(piano, 0, b0 + 1.0, 1.8, melody_pitch, int(64 * dyn))
            add_note(piano, 0, b0 + 3.0, 0.9, melody_pitch - 2, int(56 * dyn))

        # Lush strings enter gently from bar 2 onward
        if bar >= 2:
            str_vel = int((44 if bar < 4 else 58) * dyn)
            for p in pad:
                add_note(strings, 1, b0, 3.95, p, str_vel)

        # Delicate celesta shimmer on joyful/photography scenes (bars 3..11)
        if 3 <= bar <= 11 and bar % 2 == 1:
            add_note(celesta, 2, b0 + 0.5, 1.5, bell, int(54 * dyn))
            add_note(celesta, 2, b0 + 2.5, 1.4, bell + 5, int(48 * dyn))

    tracks = [build_track(meta_events), build_track(piano), build_track(strings), build_track(celesta)]
    header = b"MThd" + struct.pack(">IHHH", 6, 1, len(tracks), TPQN)
    midi_path.write_bytes(header + b"".join(tracks))


def main() -> None:
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    spec = json.loads(STORYBOARD_PATH.read_text(encoding="utf-8"))
    target_dur = float(spec["meta"].get("totalDurationSec", 35.03))

    midi_path = AUDIO_DIR / "emotive-school.mid"
    raw_wav = AUDIO_DIR / "music-raw.wav"
    final_music = AUDIO_DIR / "background-music.wav"

    print("1. Composing original emotive piano + strings MIDI...")
    generate_midi(midi_path)

    print("2. Synthesizing audio via FluidSynth + FluidR3_GM.sf2...")
    subprocess.run(
        [
            "fluidsynth",
            "-ni",
            "-g",
            "0.85",
            "-R",
            "1",
            "-C",
            "1",
            "-r",
            "48000",
            "-F",
            str(raw_wav),
            str(SOUNDFONT),
            str(midi_path),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
    )

    fade_out_start = max(0.0, target_dur - 2.6)
    print(f"3. Polishing music track to {target_dur:.2f}s with gentle fades & warm EQ...")
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-i",
            str(raw_wav),
            "-af",
            (
                f"atrim=0:{target_dur},asetpts=PTS-STARTPTS,"
                f"lowpass=f=11000,equalizer=f=280:t=q:w=1.0:g=1.5,"
                f"afade=t=in:st=0:d=1.2,afade=t=out:st={fade_out_start:.2f}:d=2.6"
            ),
            "-ar",
            "48000",
            "-ac",
            "2",
            "-c:a",
            "pcm_s16le",
            str(final_music),
        ],
        check=True,
    )
    raw_wav.unlink(missing_ok=True)

    # Wire music path & balanced background volume into storyboard.json
    spec["audio"]["musicFilePath"] = str(final_music)
    spec["audio"]["musicVolume"] = 0.24
    spec["audio"]["musicVolumeDb"] = -14
    STORYBOARD_PATH.write_text(json.dumps(spec, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(f"Background music ready: {final_music}")


if __name__ == "__main__":
    main()
