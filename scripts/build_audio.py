#!/usr/bin/env python3
"""
Génération des fichiers audio arabes : `npm run build:audio`

Pourquoi des fichiers plutôt que la synthèse du navigateur ?
L'API Web Speech dépend des voix installées chez le visiteur : correcte sur
Android, souvent absente ou robotique ailleurs. On synthétise donc une fois,
et on sert des MP3 : tout le monde entend la même chose, y compris hors ligne.

Pourquoi edge-tts et pas Piper ?
Mesuré sur le spectre, les modèles Piper « medium » plafonnent à 11 kHz
(échantillonnage 22 kHz). À cette fréquence ils sont 39 dB sous les voix
neuronales — or c'est exactement la bande qui distingue une emphatique
(ط ص ض ق) d'une consonne simple. Aucun réglage d'encodage ne rattrape ça.

Prérequis :
    python3 -m venv .venv && .venv/bin/pip install edge-tts
    ffmpeg doit être installé.

Le script est incrémental : un clip déjà présent n'est pas régénéré. Une voix
peut être traitée seule, pour en lancer deux à la fois :

    .venv/bin/python scripts/build_audio.py --voix jamal &
    .venv/bin/python scripts/build_audio.py --voix mouna &
    .venv/bin/python scripts/build_audio.py            # dialogues, ménage, manifeste
"""

from __future__ import annotations

import asyncio
import json
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata
from pathlib import Path

try:
    import edge_tts
except ImportError:
    sys.exit("edge-tts manquant : .venv/bin/pip install edge-tts")

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "src" / "data"
AUDIO = ROOT / "public" / "audio"
MANIFEST = DATA / "audio-manifest.json"

# Voix livrées. Chaque voix pèse une quarantaine de Mo ; en retirer une ne
# demande que de supprimer sa ligne, puis `npm run build:audio` — le script
# efface alors son dossier et la retire du manifeste.
VOICES = [
    {"id": "jamal", "voice": "ar-MA-JamalNeural", "label": "Jamal", "accent": "Maroc", "gender": "Homme"},
    {"id": "mouna", "voice": "ar-MA-MounaNeural", "label": "Mouna", "accent": "Maroc", "gender": "Femme"},
]

CONCURRENCY = 8          # requêtes simultanées vers le service de synthèse
PAUSE = 0.35             # silence entre deux répliques, en secondes
SPEAKER = {"أ": "jamal", "ب": "mouna"}
TURN = re.compile(r"\{([أب])\}")


def audio_hash(text: str) -> str:
    """FNV-1a sur les points de code, en base 36.

    Doit rester identique à `audioHash` de `src/utils/speech.ts`.
    """
    h = 0x811C9DC5
    for ch in text:
        h ^= ord(ch)
        h = (h * 0x01000193) & 0xFFFFFFFF
    # base 36
    if h == 0:
        return "0"
    digits = "0123456789abcdefghijklmnopqrstuvwxyz"
    out = ""
    while h:
        out = digits[h % 36] + out
        h //= 36
    return out


def collect() -> tuple[list[str], list[str]]:
    """Textes à une voix, et dialogues. La liste vient de l'application elle-même."""
    out = subprocess.run(
        ["node", str(ROOT / "scripts" / "audio-texts.mjs")], capture_output=True, check=True,
    ).stdout
    texts = json.loads(out)
    return texts["clips"], texts["dialogues"]


def run(args: list[str], **kw) -> subprocess.CompletedProcess:
    return subprocess.run(args, capture_output=True, **kw)


def peak_db(path: Path) -> float | None:
    """Crête du fichier en dB. `volumedetect` écrit sur la sortie d'erreur."""
    res = run(["ffmpeg", "-hide_banner", "-i", str(path), "-af", "volumedetect", "-f", "null", "-"])
    m = re.search(r"max_volume:\s*(-?[\d.]+) dB", res.stderr.decode("utf-8", "replace"))
    return float(m.group(1)) if m else None


def trim(src: Path, dest: Path) -> None:
    """Rogne les silences en douceur.

    40 ms de marge : un seuil trop agressif entamait l'attaque des consonnes
    et rendait les mots courts inintelligibles.
    """
    run([
        "ffmpeg", "-v", "error", "-y", "-i", str(src), "-af",
        "silenceremove=start_periods=1:start_silence=0.04:start_threshold=-50dB:detection=peak,"
        "areverse,"
        "silenceremove=start_periods=1:start_silence=0.08:start_threshold=-50dB:detection=peak,"
        "areverse,apad=pad_dur=0.04",
        "-ar", "24000", "-ac", "1", str(dest),
    ], check=True)


def loudness(path: Path) -> dict | None:
    """Mesure du volume perçu, ou None si le fichier est silencieux."""
    out = run([
        "ffmpeg", "-hide_banner", "-nostats", "-i", str(path),
        "-af", "loudnorm=I=-16:TP=-1.5:print_format=json", "-f", "null", "-",
    ]).stderr.decode("utf-8", "replace")
    block = re.search(r"\{[^{}]*\}", out[out.rfind("{"):] or "{}")
    stats = json.loads(block.group(0)) if block else {}
    return None if str(stats.get("input_i", "-inf")).lstrip("-").startswith("inf") else stats


def encode(src: Path, dest: Path, stats: dict, kbps: int) -> None:
    """Égalise le volume en DEUX passes (mesure, puis gain unique) et encode.

    En une seule passe, ffmpeg applique un gain dynamique qui pompe sur les
    clips de moins de trois secondes.
    """
    norm = (
        "loudnorm=I=-16:TP=-1.5:LRA=11:linear=true"
        f":measured_I={stats['input_i']}:measured_TP={stats['input_tp']}"
        f":measured_LRA={stats['input_lra']}:measured_thresh={stats['input_thresh']}"
        # L'encodage MP3 peut dépasser la crête demandée : on garde une marge.
        ",alimiter=limit=0.8:level=disabled"
    )
    dest.parent.mkdir(parents=True, exist_ok=True)
    run([
        "ffmpeg", "-v", "error", "-y", "-i", str(src), "-af", norm,
        "-codec:a", "libmp3lame", "-b:a", f"{kbps}k", "-ac", "1", "-ar", "24000", str(dest),
    ], check=True)


def post_process(src: Path, dest: Path, kbps: int) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "trim.wav"
        trim(src, wav)
        stats = loudness(wav)
        if stats is None:
            # Sur quelques clips très courts, le rognage emporte tout le signal.
            wav = Path(tmp) / "brut.wav"
            run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-ar", "24000", "-ac", "1", str(wav)], check=True)
            stats = loudness(wav)
            if stats is None:
                raise RuntimeError("le clip synthétisé est silencieux")
        encode(wav, dest, stats, kbps)


def bitrate(text: str) -> int:
    """La source est à 48 kbit/s. On garde de la marge sur les mots isolés, où
    tout se joue sur l'attaque d'une consonne ; une phrase n'en a pas besoin."""
    return 64 if len(text) <= 22 else 48


async def fetch(voice: str, text: str, dest: Path) -> None:
    """Demande la synthèse au service, avec trois tentatives."""
    for attempt in range(3):
        try:
            await edge_tts.Communicate(text, voice).save(str(dest))
            if dest.stat().st_size < 1500:
                raise RuntimeError("réponse vide")
            return
        except Exception:  # service indisponible, coupure réseau…
            if attempt == 2:
                raise
            await asyncio.sleep(1.5 * (attempt + 1))


def check_level(dest: Path) -> None:
    """Un traitement mal réglé produit des fichiers valides mais muets."""
    level = peak_db(dest)
    if level is None or level < -35:
        dest.unlink(missing_ok=True)
        raise RuntimeError(f"clip inaudible (crête {level} dB)")


async def make_clip(voice: str, text: str, dest: Path) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        raw = Path(tmp) / "raw.mp3"
        await fetch(voice, text, raw)
        await asyncio.to_thread(post_process, raw, dest, bitrate(text))
    await asyncio.to_thread(check_level, dest)


async def make_dialogue(voices: dict[str, str], text: str, dest: Path) -> None:
    """Chaque réplique par sa voix, puis le tout bout à bout, avec une pause."""
    parts = TURN.split(text)[1:]
    turns = [(SPEAKER[parts[i]], parts[i + 1].strip()) for i in range(0, len(parts), 2)]
    with tempfile.TemporaryDirectory() as tmp:
        wavs = []
        for n, (speaker, line) in enumerate(turns):
            raw, wav = Path(tmp) / f"{n}.mp3", Path(tmp) / f"{n}.wav"
            await fetch(voices[speaker], line, raw)
            await asyncio.to_thread(trim, raw, wav)
            wavs.append(wav)

        def join() -> None:
            inputs = [arg for wav in wavs for arg in ("-i", str(wav))]
            pads = "".join(f"[{i}:a]apad=pad_dur={PAUSE}[p{i}];" for i in range(len(wavs)))
            chain = "".join(f"[p{i}]" for i in range(len(wavs)))
            whole = Path(tmp) / "tout.wav"
            run([
                "ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex",
                f"{pads}{chain}concat=n={len(wavs)}:v=0:a=1[out]", "-map", "[out]", str(whole),
            ], check=True)
            stats = loudness(whole)
            if stats is None:
                raise RuntimeError("dialogue silencieux")
            encode(whole, dest, stats, 48)

        await asyncio.to_thread(join)
    await asyncio.to_thread(check_level, dest)


async def produce(name: str, folder: Path, texts: list[str], make) -> tuple[int, list[str]]:
    """Crée les clips manquants d'un dossier. Renvoie leur nombre et les échecs."""
    folder.mkdir(parents=True, exist_ok=True)
    todo = [(t, folder / f"{audio_hash(t)}.mp3") for t in texts]
    todo = [(t, d) for t, d in todo if not d.exists()]
    print(f"{name} : {len(todo)} à créer, {len(texts) - len(todo)} déjà là", flush=True)
    sem = asyncio.Semaphore(CONCURRENCY)
    failures: list[str] = []
    done = 0

    async def one(text: str, dest: Path) -> None:
        nonlocal done
        async with sem:
            try:
                await make(text, dest)
            except Exception as err:
                failures.append(f"{name} « {text[:50]} » : {str(err).splitlines()[0] if str(err) else type(err).__name__}")
        done += 1
        if done % 200 == 0:
            print(f"{name} : {done}/{len(todo)}", flush=True)

    await asyncio.gather(*(one(t, d) for t, d in todo))
    return len(todo) - len(failures), failures


def clean_and_describe(clips: list[str], dialogues: list[str]) -> None:
    """Retire les clips devenus inutiles, puis écrit le manifeste."""
    keep = {
        **{v["id"]: {audio_hash(t) for t in clips} for v in VOICES},
        "dialogues": {audio_hash(t) for t in dialogues},
    }
    removed = 0
    for folder in (d for d in AUDIO.iterdir() if d.is_dir()):
        if folder.name not in keep:
            shutil.rmtree(folder)
            continue
        for f in folder.glob("*.mp3"):
            if f.stem not in keep[folder.name]:
                f.unlink()
                removed += 1

    # Le manifeste ne promet que ce qui existe pour toutes les voix.
    present = [{f.stem for f in (AUDIO / v["id"]).glob("*.mp3")} for v in VOICES]
    MANIFEST.write_text(json.dumps({
        "voices": [{k: v for k, v in s.items() if k != "voice"} for s in VOICES],
        "clips": sorted(set.intersection(*present)),
        "dialogues": sorted(f.stem for f in (AUDIO / "dialogues").glob("*.mp3")),
    }, ensure_ascii=False), encoding="utf-8")
    size = sum(f.stat().st_size for f in AUDIO.rglob("*.mp3"))
    print(f"✔ manifeste écrit, {removed} clip(s) obsolète(s) retiré(s), {size / 1048576:.1f} Mo au total")


async def main() -> int:
    if shutil.which("ffmpeg") is None:
        sys.exit("ffmpeg manquant")
    only = sys.argv[sys.argv.index("--voix") + 1] if "--voix" in sys.argv else None
    clips, dialogues = collect()
    clips = [unicodedata.normalize("NFC", t) for t in clips]
    dialogues = [unicodedata.normalize("NFC", t) for t in dialogues]
    voices = {v["id"]: v["voice"] for v in VOICES}
    failures: list[str] = []

    for spec in VOICES:
        if only in (None, spec["id"]):
            voice = spec["voice"]
            _, failed = await produce(
                spec["label"], AUDIO / spec["id"], clips, lambda t, d, v=voice: make_clip(v, t, d),
            )
            failures += failed
    if only in (None, "dialogues"):
        _, failed = await produce(
            "Dialogues", AUDIO / "dialogues", dialogues, lambda t, d: make_dialogue(voices, t, d),
        )
        failures += failed
    if only is None:
        clean_and_describe(clips, dialogues)

    if failures:
        print(f"⚠ {len(failures)} échec(s) :")
        for f in failures[:15]:
            print("   - " + f)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
