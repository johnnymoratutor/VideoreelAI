#!/usr/bin/env python3
"""
Generates warm MALE neural Spanish voice-over clips per scene using edge-tts ($0),
extracts real WordBoundary timestamps, synthesizes a realistic subtle DSLR shutter
click synced to Scene 3's optical flash, aligns all 5 scenes on the exact 35s
TransitionSeries timeline, and writes projects/fotoaprendizaje-escolar-3d/storyboard.json.
"""
import asyncio
import json
import subprocess
from pathlib import Path

import edge_tts

ROOT = Path("/home/antigravity/johnnymoratutor/VideoreelAI")
PROJECT_DIR = ROOT / "projects" / "fotoaprendizaje-escolar-3d"
AUDIO_DIR = PROJECT_DIR / "audio"
STORYBOARD_PATH = PROJECT_DIR / "storyboard.json"
MUSIC_SRC = ROOT / "projects" / "fotoaprendizaje-escolar-promo" / "audio" / "emotive-school.mid"
SOUNDFONT = Path("/usr/share/sounds/sf2/FluidR3_GM.sf2")

# Warm, natural male Spanish neural voice (Dominican Republic / Latin America broadcast feel)
PRIMARY_VOICE = "es-DO-EmilioNeural"
FALLBACK_VOICE = "es-MX-JorgeNeural"
RATE = "+6%"
PITCH = "-2Hz"  # Slightly deeper, warm cinematic male storytelling resonance
LEAD_IN_SEC = 0.28
TAIL_PAD_SEC = 0.48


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


async def synth_scene(text: str, out_mp3: Path, voice: str) -> list[dict]:
    communicate = edge_tts.Communicate(
        text,
        voice=voice,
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


def synthesize_shutter_sfx(out_wav: Path) -> None:
    """Creates a realistic, crisp two-transient DSLR mechanical shutter click via FFmpeg."""
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-f",
            "lavfi",
            "-i",
            "anoisesrc=d=0.14:c=white:r=48000",
            "-af",
            (
                "highpass=f=1200,lowpass=f=7800,"
                "aeval='val(0)*(exp(-t*95) + 0.75*gte(t,0.048)*exp(-(t-0.048)*110))',"
                "volume=0.85"
            ),
            "-ar",
            "48000",
            "-ac",
            "2",
            "-c:a",
            "pcm_s16le",
            str(out_wav),
        ],
        check=True,
    )


def render_matched_music(target_dur: float, out_wav: Path) -> None:
    raw_wav = AUDIO_DIR / "music-raw.wav"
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
            str(MUSIC_SRC),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
    )
    fade_out_start = max(0.0, target_dur - 2.6)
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
            str(out_wav),
        ],
        check=True,
    )
    raw_wav.unlink(missing_ok=True)


async def main() -> None:
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)

    # Probe primary male voice first for WordBoundary support
    voice = PRIMARY_VOICE
    test_mp3 = AUDIO_DIR / "_probe.mp3"
    try:
        test_words = await synth_scene("Hola mundo.", test_mp3, PRIMARY_VOICE)
        if not test_words:
            voice = FALLBACK_VOICE
    except Exception:
        voice = FALLBACK_VOICE
    finally:
        test_mp3.unlink(missing_ok=True)

    print(f"Selected male neural voice: {voice}")

    base_scenes = [
        {
            "id": "scene-01-el-recuerdo",
            "order": 1,
            "template": "image_spotlight",
            "badge": "EL RECUERDO",
            "headline": "«Los años escolares pasan volando…»",
            "subheadline": "Cada sonrisa guarda una etapa irrepetible.",
            "highlightWords": ["años", "escolares", "volando"],
            "visualDescription": "Estilo 3D Pixar: Lucas en uniforme escolar mira a la cámara y sonríe bajo rayos de sol dorados mientras la cámara realiza un dolly 3D lento.",
            "narrationText": "Los años escolares pasan volando. Cada mañana y cada sonrisa crecen más rápido de lo que imaginamos.",
            "visualPreset": "school3d-boy",
            "camera": {"preset": "zoomIn", "intensity": 0.72, "focusX": 0.5, "focusY": 0.42},
            "transitionOut": {"type": "fade", "durationFrames": 15, "sfx": "none"},
            "entrance": "cinematicFade",
            "exit": "fadeOut",
        },
        {
            "id": "scene-02-la-experiencia",
            "order": 2,
            "template": "image_spotlight",
            "badge": "LA EXPERIENCIA",
            "headline": "«Pero hay momentos que merecen quedarse para siempre»",
            "subheadline": "Amistad, alegría y recuerdos reales en el colegio.",
            "highlightWords": ["momentos", "siempre"],
            "visualDescription": "Estilo 3D Pixar: Lucas, Sofía y Leo ríen juntos en el patio soleado del colegio disfrutando una sesión fotográfica con paralaje y destellos cálidos.",
            "narrationText": "Pero hay momentos en el colegio, entre amigos y risas, que merecen quedarse guardados para siempre.",
            "visualPreset": "school3d-friends",
            "camera": {"preset": "panRight", "intensity": 0.52, "focusX": 0.5, "focusY": 0.46},
            "transitionOut": {"type": "slide", "durationFrames": 15, "sfx": "whoosh"},
            "entrance": "parallaxRise",
            "exit": "fadeOut",
        },
        {
            "id": "scene-03-la-fotografia",
            "order": 3,
            "template": "image_spotlight",
            "badge": "LA FOTOGRAFÍA",
            "headline": "De la sonrisa real al retrato terminado",
            "subheadline": "Cuidado profesional en cada toma escolar.",
            "highlightWords": ["sonrisa", "retrato", "terminado"],
            "visualDescription": "Estilo 3D Pixar: fotógrafo escolar enfocando a Sofía con cámara DSLR -> destello óptico y sonido de obturador -> revelación 3D del retrato impreso terminado.",
            "narrationText": "Cuidamos la luz, el gesto y cada detalle para transformar una sonrisa natural en un retrato inolvidable.",
            "visualPreset": "school3d-shutter",
            "camera": {"preset": "focusPoint", "intensity": 0.5, "focusX": 0.55, "focusY": 0.45},
            "transitionOut": {"type": "fade", "durationFrames": 15, "sfx": "none"},
            "entrance": "irisReveal",
            "exit": "fadeOut",
        },
        {
            "id": "scene-04-recuerdo-familiar",
            "order": 4,
            "template": "image_spotlight",
            "badge": "EL RECUERDO FAMILIAR",
            "headline": "«Una fotografía puede convertirse en un tesoro familiar»",
            "subheadline": "Emoción que trasciende generaciones.",
            "highlightWords": ["fotografía", "tesoro", "familiar"],
            "visualDescription": "Estilo 3D Pixar: madre emocionada observando la fotografía impresa enmarcada de su hijo Lucas graduándose bajo luz dorada.",
            "narrationText": "Con el paso del tiempo, una fotografía impresa se convierte en el tesoro más valioso de toda la familia.",
            "visualPreset": "school3d-family",
            "camera": {"preset": "kenBurns", "intensity": 0.65, "focusX": 0.58, "focusY": 0.52},
            "transitionOut": {"type": "fade", "durationFrames": 15, "sfx": "none"},
            "entrance": "cinematicFade",
            "exit": "zoomOutFade",
        },
        {
            "id": "scene-05-cierre-cta",
            "order": 5,
            "template": "cta_outro",
            "badge": "FOTOAPRENDIZAJE ESCOLAR",
            "headline": "«Creamos recuerdos que duran toda la vida»",
            "subheadline": "Sesiones escolares con calidez, puntualidad y calidad de estudio.",
            "highlightWords": ["recuerdos", "toda", "vida"],
            "visualDescription": "Galería 3D flotante con las fotografías escolares de Lucas, Sofía y graduación junto al logotipo de FotoAprendizaje y llamada a la acción.",
            "narrationText": "Creamos recuerdos que duran toda la vida. FotoAprendizaje. Tu historia también merece ser fotografiada.",
            "visualPreset": "school3d-collage",
            "camera": {"preset": "zoomIn", "intensity": 0.42, "focusX": 0.5, "focusY": 0.48},
            "transitionOut": {"type": "none", "durationFrames": 0, "sfx": "none"},
            "entrance": "cinematicFade",
            "exit": "none",
        },
    ]

    fps = 30
    placements: list[tuple[Path, float]] = []
    shutter_global_sec = 16.5
    scenes_json = []

    cursor_frames = 0
    end_frame = 0
    for idx, sc in enumerate(base_scenes):
        is_last = idx == len(base_scenes) - 1
        out_mp3 = AUDIO_DIR / f"{sc['id']}-male.mp3"
        words = await synth_scene(sc["narrationText"], out_mp3, voice)
        spoken_dur = probe_duration(out_mp3)

        effective_dur = round(max(5.8, spoken_dur + LEAD_IN_SEC + TAIL_PAD_SEC), 2)
        duration_frames = round(effective_dur * fps)
        trans_frames = 0 if is_last else sc["transitionOut"]["durationFrames"]
        start_sec_global = cursor_frames / fps

        placements.append((out_mp3, start_sec_global + LEAD_IN_SEC))

        # Capture exact global second of Scene 3's 46% shutter flash
        if sc["id"] == "scene-03-la-fotografia":
            shutter_global_sec = round(start_sec_global + (duration_frames * 0.46) / fps, 3)

        scene_entry = {
            "id": sc["id"],
            "order": sc["order"],
            "template": sc["template"],
            "durationSec": effective_dur,
            "durationFrames": duration_frames,
            "visualDescription": sc["visualDescription"],
            "badge": sc["badge"],
            "headline": sc["headline"],
            "subheadline": sc["subheadline"],
            "highlightWords": sc["highlightWords"],
            "narration": {
                "text": sc["narrationText"],
                "audioPath": str(out_mp3),
                "wordTimestamps": words,
            },
            "subtitlesEnabled": True,
            "visuals": [
                {
                    "id": f"vis-3d-{sc['order']}",
                    "kind": "local-image",
                    "label": sc["visualDescription"],
                    "preset": sc["visualPreset"],
                    "animationIn": "fadeUp",
                    "idleMotion": "none",
                }
            ],
            "layers": [
                {"id": f"l3d-{sc['order']}-bg", "type": "background", "zIndex": 0, "visible": True, "parallaxDepth": -0.45},
                {"id": f"l3d-{sc['order']}-cap", "type": "caption", "zIndex": 40, "visible": True, "parallaxDepth": 0},
            ],
            "animations": {"entrance": sc["entrance"], "exit": sc["exit"], "speed": 0.92},
            "camera": sc["camera"],
            "transitionOut": sc["transitionOut"],
            "sfxCues": [{"atSec": round((duration_frames * 0.46) / fps, 2), "type": "shutter", "volume": 0.55}]
            if sc["id"] == "scene-03-la-fotografia"
            else [],
        }

        if sc["template"] == "image_spotlight":
            scene_entry["spotlight"] = {
                "caption": sc["subheadline"],
                "cameraSettings": "85mm · f/1.8 · 3D CINEMA",
                "focusLabel": "AF-C · SONRISA",
                "showRuleOfThirds": False,
                "visualPreset": sc["visualPreset"],
            }
        else:
            scene_entry["cta"] = {
                "buttonText": "FotoAprendizaje. Tu historia también merece ser fotografiada.",
                "summaryPoints": ["Retratos naturales", "Impresión profesional", "Colegios y graduaciones"],
                "website": "fotoaprendizaje.com",
                "handle": "@fotoaprendizaje",
            }

        scenes_json.append(scene_entry)
        print(
            f"  [{sc['order']}/5] {sc['id']}: spoken={spoken_dur:.2f}s | scene={effective_dur:.2f}s "
            f"({duration_frames}f) | start={start_sec_global:.2f}s | words={len(words)}"
        )
        end_frame = cursor_frames + duration_frames
        cursor_frames = end_frame - trans_frames

    total_sec = round(end_frame / fps, 2)

    # Synthesize subtle DSLR shutter click & mix into master narration + SFX stem
    shutter_wav = AUDIO_DIR / "shutter-sfx.wav"
    synthesize_shutter_sfx(shutter_wav)

    narration_master = AUDIO_DIR / "narration-male-master.wav"
    ffmpeg_cmd = ["ffmpeg", "-y", "-v", "error"]
    for mp3_path, _ in placements:
        ffmpeg_cmd.extend(["-i", str(mp3_path)])
    ffmpeg_cmd.extend(["-i", str(shutter_wav)])

    filter_parts = []
    mix_inputs = []
    for i, (_, delay_sec) in enumerate(placements):
        delay_ms = int(round(delay_sec * 1000))
        # Warm broadcast male voice EQ (clean sub cut, warm chest at 160Hz, clarity at 3kHz)
        filter_parts.append(
            f"[{i}:a]aformat=sample_rates=48000:channel_layouts=stereo,"
            f"highpass=f=75,equalizer=f=160:t=q:w=1.1:g=1.6,equalizer=f=3000:t=q:w=1.2:g=2.2,"
            f"adelay={delay_ms}|{delay_ms}[v{i}]"
        )
        mix_inputs.append(f"[v{i}]")

    shutter_idx = len(placements)
    shutter_ms = int(round(shutter_global_sec * 1000))
    filter_parts.append(
        f"[{shutter_idx}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=0.55,"
        f"adelay={shutter_ms}|{shutter_ms}[shutter]"
    )
    mix_inputs.append("[shutter]")

    filter_complex = (
        ";".join(filter_parts)
        + f";{''.join(mix_inputs)}amix=inputs={len(mix_inputs)}:normalize=0,"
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

    music_wav = AUDIO_DIR / "background-music-3d.wav"
    render_matched_music(total_sec, music_wav)

    full_script = "\n".join(
        f"[Escena {sc['order']} · {sc['badge']}] {sc['narration']['text']}" for sc in scenes_json
    )

    spec = {
        "version": "2.0.0",
        "meta": {
            "id": "fa-fotoaprendizaje-escolar-3d",
            "slug": "fotoaprendizaje-escolar-3d",
            "title": "FotoAprendizaje · Fotografía Escolar 3D — Recuerdos para toda la vida",
            "topic": "Video promocional 3D estilo Pixar/Disney de fotografía escolar",
            "objective": "Transmitir a los padres la importancia de conservar los recuerdos escolares con estética 3D cinematográfica y voz masculina cálida",
            "audience": "Padres, madres y familias con hijos en etapa escolar",
            "publishFormat": "instagram-reels",
            "visualStyle": "cinematic-documentary",
            "narrativeTone": "inspirador",
            "language": "es",
            "targetDurationSec": 35,
            "totalDurationSec": total_sec,
            "fps": fps,
            "width": 1080,
            "height": 1920,
            "aspectRatio": "9:16",
            "plannedExportFormats": ["9:16", "16:9", "1:1"],
            "createdAt": "2026-12-23T23:55:00.000Z",
            "generator": "local",
        },
        "fullScript": full_script,
        "safeZones": {"top": 180, "bottom": 280, "left": 72, "right": 120, "showGuides": False},
        "styleBible": {
            "artDirection": "Pixar and Disney-inspired stylized 3D CGI feature film cinematography with 2.5D parallax compositing, volumetric sunbeams, and warm bokeh",
            "lighting": "Golden-hour sunlit school classroom and courtyard lighting with soft rim glow and warm lens flare",
            "colorMood": "Warm amber gold, rich espresso shadows, creamy portrait ivory, and classic navy school uniforms",
            "accentColor": "#F59E0B",
            "secondaryColor": "#14B8A6",
            "promptPrefix": "Pixar and Disney-inspired 3D CGI animated film still, 9:16 vertical,",
            "promptSuffix": "subsurface scattering, golden hour sunbeams, shallow depth of field",
            "negativePrompt": "flat 2D clip art, harsh lighting, watermark, distorted text",
        },
        "characters": [
            {
                "id": "lucas-student",
                "name": "Lucas",
                "role": "Estudiante en uniforme escolar y graduación (3D Pixar)",
                "appearancePrompt": "8-year-old Latin American boy in navy school uniform vest, white shirt, gold tie",
                "referenceImagePath": "school3d/scene1-boy.jpg",
                "svgTraits": {
                    "skinTone": "#ECC1A1",
                    "hairColor": "#2C1E16",
                    "shirtColor": "#1E3A5F",
                    "accentColor": "#F59E0B",
                    "hasGlasses": False,
                    "hasCameraStrap": False,
                    "ageGroup": "child",
                    "hairStyle": "short",
                    "outfit": "school-uniform",
                    "tieColor": "#B45309",
                    "cheekBlush": True,
                },
            }
        ],
        "assetRegistry": {
            "aiImageGenerationActive": False,
            "characters": [],
            "objects": [
                {
                    "id": "plate-3d-boy",
                    "name": "Placa 3D Lucas (Escena 1)",
                    "kind": "local-image",
                    "description": "Render 3D estilizado de Lucas en aula soleada.",
                    "assetPath": "school3d/scene1-boy.jpg",
                },
                {
                    "id": "plate-3d-friends",
                    "name": "Placa 3D Sesión Escolar (Escena 2)",
                    "kind": "local-image",
                    "description": "Render 3D de Lucas, Sofía y Leo en el patio escolar.",
                    "assetPath": "school3d/scene2-friends.jpg",
                },
                {
                    "id": "plate-3d-photographer",
                    "name": "Placa 3D Fotógrafo y Sofía (Escena 3 Acto 1)",
                    "kind": "local-image",
                    "description": "Fotógrafo escolar encuadrando a Sofía con cámara DSLR.",
                    "assetPath": "school3d/scene3-photographer.jpg",
                },
                {
                    "id": "plate-3d-sofia-print",
                    "name": "Placa 3D Retrato Terminado Sofía (Escena 3 Acto 2)",
                    "kind": "local-image",
                    "description": "Retrato escolar terminado de Sofía para revelación en marco 3D.",
                    "assetPath": "school3d/scene3b-sofia-portrait.jpg",
                },
                {
                    "id": "plate-3d-family",
                    "name": "Placa 3D Madre con Foto Graduación (Escena 4)",
                    "kind": "local-image",
                    "description": "Madre observando emocionada el retrato enmarcado de Lucas graduándose.",
                    "assetPath": "school3d/scene4-family-grad.jpg",
                },
                {
                    "id": "plate-3d-lucas-grad",
                    "name": "Placa 3D Retrato Graduación Lucas (Escena 5)",
                    "kind": "local-image",
                    "description": "Retrato de graduación de Lucas para el collage 3D final.",
                    "assetPath": "school3d/lucas-grad-print.jpg",
                },
            ],
            "backgrounds": [],
            "graphics": [],
        },
        "audio": {
            "narrationMode": "imported",
            "narrationFilePath": str(narration_master),
            "musicFilePath": str(music_wav),
            "narrationVolume": 1,
            "musicVolume": 0.6,
            "sfxVolume": 0.55,
            "enableProceduralSfx": False,
            "musicVolumeDb": -4,
            "duckingDb": -10,
            "speakingRateWpm": 170,
            "loudnessTargetLufs": -14,
        },
        "scenes": scenes_json,
    }

    STORYBOARD_PATH.write_text(json.dumps(spec, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"\nMale narration + shutter SFX master: {narration_master} ({probe_duration(narration_master):.2f}s)")
    print(f"Shutter click placed at global {shutter_global_sec:.2f}s")
    print(f"Background music: {music_wav} ({probe_duration(music_wav):.2f}s)")
    print(f"Storyboard saved: {STORYBOARD_PATH} ({total_sec:.2f}s, {end_frame} frames)")


if __name__ == "__main__":
    asyncio.run(main())
