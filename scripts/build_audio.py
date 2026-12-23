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

Le script est incrémental : un clip déjà présent n'est pas régénéré.
"""

from __future__ import annotations

import asyncio
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

try:
    import edge_tts
except ImportError:
    sys.exit("edge-tts manquant : .venv/bin/pip install edge-tts")

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "src" / "data"
AUDIO = ROOT / "public" / "audio"
MANIFEST = DATA / "audio-manifest.json"

# Voix livrées. Chaque voix pèse ~11 Mo dans le dépôt ; en retirer une ne
# demande que de supprimer sa ligne, puis `npm run build:audio` — le script
# efface alors son dossier et la retire du manifeste.
VOICES = [
    {"id": "jamal", "voice": "ar-MA-JamalNeural", "label": "Jamal", "accent": "Maroc", "gender": "Homme"},
    {"id": "mouna", "voice": "ar-MA-MounaNeural", "label": "Mouna", "accent": "Maroc", "gender": "Femme"},
]

CONCURRENCY = 6          # requêtes simultanées vers le service de synthèse
ARABIC = re.compile(r"[\u0621-\u064A]")
DIACRITICS = re.compile(r"[\u064B-\u0652\u0670]")
TATWEEL = "\u0640"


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


def load(name: str):
    return json.loads((DATA / f"{name}.json").read_text(encoding="utf-8"))


def collect() -> dict[str, str]:
    """Textes à synthétiser → étiquette lisible, pour les messages."""
    items: dict[str, str] = {}

    def add(text, label):
        if not text:
            return
        t = str(text).strip()
        if not ARABIC.search(t) or re.search(r"[a-zA-Z0-9]", t):
            return
        items.setdefault(t, label)

    for letter in load("alphabet"):
        add(letter.get("nameArabic"), f"lettre {letter['name']}")

    for word in load("vocabulary"):
        add(word["arabic"], f"mot {word['translation']}")

    for expr in load("expressions"):
        add(expr["arabic"], f"expression {expr['translation']}")

    # Pour les verbes : forme de dictionnaire et inaccompli. Synthétiser les
    # 1 144 formes conjuguées pèserait une quinzaine de mégaoctets par voix.
    for verb in load("conjugations"):
        add(verb["arabic"], f"verbe {verb['translation']}")
        add(verb["present"], f"verbe {verb['translation']} (inaccompli)")

    for story in load("stories"):
        for seg in story["segments"]:
            add(seg["arabic"], f"histoire {story['id']}")

    # Les exemples des leçons : c'est ce qui rend les fiches de cours écoutables.
    for lesson in load("lessons"):
        for raw in _lesson_snippets(lesson["content"]):
            add(raw, f"exemple {lesson['id']}")

    return items


def _lesson_snippets(markdown: str):
    """Mots arabes isolables d'une leçon : passages en gras et cellules de tableau."""
    candidates = [m.group(1) for m in re.finditer(r"\*\*([^*]+)\*\*", markdown)]
    for line in markdown.splitlines():
        if line.startswith("|"):
            candidates.extend(line.split("|"))

    for raw in candidates:
        text = raw.replace("**", "").strip()
        if TATWEEL in text:
            continue  # formes d'écriture isolées, pas des mots
        if "،" in text:
            continue  # énumérations de lettres, illisibles à voix haute
        if len(DIACRITICS.sub("", text).replace(" ", "")) < 3 or len(text) > 60:
            continue
        yield text


def run(args: list[str], **kw) -> subprocess.CompletedProcess:
    return subprocess.run(args, capture_output=True, **kw)


def peak_db(path: Path) -> float | None:
    """Crête du fichier en dB. `volumedetect` écrit sur la sortie d'erreur."""
    res = run(["ffmpeg", "-hide_banner", "-i", str(path), "-af", "volumedetect", "-f", "null", "-"])
    m = re.search(r"max_volume:\s*(-?[\d.]+) dB", res.stderr.decode("utf-8", "replace"))
    return float(m.group(1)) if m else None


def post_process(src: Path, dest: Path) -> None:
    """Rogne les silences en douceur, puis égalise le volume perçu.

    Le rognage laisse 40 ms de marge : un seuil trop agressif entamait
    l'attaque des consonnes et rendait les mots courts inintelligibles.
    La normalisation est en DEUX passes (mesure puis gain unique) : en une
    seule passe, ffmpeg applique un gain dynamique qui pompe sur les clips
    de moins de trois secondes.
    """
    with tempfile.TemporaryDirectory() as tmp:
        trimmed = Path(tmp) / "trim.wav"
        run([
            "ffmpeg", "-v", "error", "-y", "-i", str(src), "-af",
            "silenceremove=start_periods=1:start_silence=0.04:start_threshold=-50dB:detection=peak,"
            "areverse,"
            "silenceremove=start_periods=1:start_silence=0.08:start_threshold=-50dB:detection=peak,"
            "areverse,apad=pad_dur=0.04",
            str(trimmed),
        ], check=True)

        measure = run([
            "ffmpeg", "-hide_banner", "-nostats", "-i", str(trimmed),
            "-af", "loudnorm=I=-16:TP=-1.5:print_format=json", "-f", "null", "-",
        ]).stderr.decode("utf-8", "replace")
        block = re.search(r"\{[^{}]*\}", measure[measure.rfind("{"):] or "{}")
        stats = json.loads(block.group(0)) if block else {}

        # Sur quelques clips très courts et peu sonores, le rognage emporte
        # tout le signal : loudnorm mesure alors -inf et ffmpeg refuse de
        # travailler. On repart dans ce cas du fichier non rogné.
        if str(stats.get("input_i", "")).lstrip("-").startswith("inf"):
            trimmed = Path(tmp) / "fallback.wav"
            run(["ffmpeg", "-v", "error", "-y", "-i", str(src), str(trimmed)], check=True)
            measure = run([
                "ffmpeg", "-hide_banner", "-nostats", "-i", str(trimmed),
                "-af", "loudnorm=I=-16:TP=-1.5:print_format=json", "-f", "null", "-",
            ]).stderr.decode("utf-8", "replace")
            block = re.search(r"\{[^{}]*\}", measure[measure.rfind("{"):] or "{}")
            stats = json.loads(block.group(0)) if block else {}
            if str(stats.get("input_i", "")).lstrip("-").startswith("inf"):
                raise RuntimeError("le clip synthétisé est silencieux")

        norm = (
            "loudnorm=I=-16:TP=-1.5:LRA=11"
            f":measured_I={stats.get('input_i', -24)}"
            f":measured_TP={stats.get('input_tp', -6)}"
            f":measured_LRA={stats.get('input_lra', 7)}"
            f":measured_thresh={stats.get('input_thresh', -34)}"
            ":linear=true"
        )
        dest.parent.mkdir(parents=True, exist_ok=True)
        run([
            "ffmpeg", "-v", "error", "-y", "-i", str(trimmed), "-af", norm,
            # 64 kbit/s mono à 24 kHz : au-dessus, on encode du silence et du bruit de
        # fond. À 500 mots et deux voix on vise ~11 Mo au lieu de 22.
        "-codec:a", "libmp3lame", "-b:a", "64k", "-ac", "1", "-ar", "24000", str(dest),
        ], check=True)


async def synthesize(voice: str, text: str, dest: Path, sem: asyncio.Semaphore) -> str | None:
    """Renvoie None si tout s'est bien passé, sinon le message d'erreur."""
    async with sem:
        for attempt in range(3):
            with tempfile.TemporaryDirectory() as tmp:
                raw = Path(tmp) / "raw.mp3"
                try:
                    await edge_tts.Communicate(text, voice).save(str(raw))
                    if raw.stat().st_size < 1500:
                        raise RuntimeError("réponse vide")
                    post_process(raw, dest)
                except Exception as err:  # service indisponible, coupure réseau…
                    if attempt == 2:
                        return str(err).split("\n")[0]
                    await asyncio.sleep(1.5 * (attempt + 1))
                    continue

            level = peak_db(dest)
            # Un traitement mal réglé produit des fichiers valides mais muets.
            if level is None or level < -35:
                dest.unlink(missing_ok=True)
                return f"clip inaudible (crête {level} dB)"
            return None
    return "échec inconnu"


async def main() -> int:
    if shutil.which("ffmpeg") is None:
        sys.exit("ffmpeg manquant")

    items = collect()
    hashes = sorted({audio_hash(t) for t in items})
    print(f"{len(items)} textes · {len(VOICES)} voix · {len(items) * len(VOICES)} clips attendus\n")

    sem = asyncio.Semaphore(CONCURRENCY)
    failures: list[str] = []
    created = reused = 0

    for spec in VOICES:
        out_dir = AUDIO / spec["id"]
        out_dir.mkdir(parents=True, exist_ok=True)
        todo = []
        for text, label in items.items():
            dest = out_dir / f"{audio_hash(text)}.mp3"
            if dest.exists():
                reused += 1
            else:
                todo.append((text, label, dest))

        print(f"  {spec['label']:8s} {len(todo):4d} à générer, {len(items) - len(todo):4d} déjà là")
        done = 0
        for chunk in (todo[i:i + 40] for i in range(0, len(todo), 40)):
            results = await asyncio.gather(*(synthesize(spec["voice"], t, d, sem) for t, _, d in chunk))
            for (text, label, _), err in zip(chunk, results):
                if err:
                    failures.append(f"{spec['id']} · {label} « {text} » : {err}")
                else:
                    created += 1
            done += len(chunk)
            print(f"\r    {done}/{len(todo)}", end="", flush=True)
        if todo:
            print()

    # Les clips devenus inutiles (texte corrigé) encombreraient le dépôt,
    # tout comme le dossier d'une voix qu'on a cessé de livrer.
    keep = {f"{h}.mp3" for h in hashes}
    live = {s["id"] for s in VOICES}
    removed = 0
    for folder in AUDIO.iterdir():
        if not folder.is_dir():
            continue
        if folder.name not in live:
            removed += len(list(folder.glob("*.mp3")))
            shutil.rmtree(folder)
            continue
        for f in folder.glob("*.mp3"):
            if f.name not in keep:
                f.unlink()
                removed += 1

    MANIFEST.write_text(json.dumps({
        "voices": [{k: v for k, v in s.items() if k != "voice"} for s in VOICES],
        "clips": hashes,
    }, ensure_ascii=False), encoding="utf-8")

    total = sum(f.stat().st_size for s in VOICES for f in (AUDIO / s["id"]).glob("*.mp3"))
    print(f"\n✔ {created} créés, {reused} réutilisés" + (f", {removed} obsolètes supprimés" if removed else ""))
    print(f"  {total / 1048576:.1f} Mo dans public/audio")

    if failures:
        print(f"\n⚠ {len(failures)} échec(s) :")
        for f in failures[:10]:
            print("   - " + f)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
