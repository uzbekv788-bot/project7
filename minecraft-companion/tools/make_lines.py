"""Adds his lines to sounds.json (in the fallback and, if it is there, in the local voice/ folder)
and synthesizes the fallback clips with espeak-ng and ffmpeg."""
import json
import pathlib
import subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent
FALLBACK = ROOT / "common/src/main/fallback/assets/naparnik"
LINES = {
    "finally": "Lisbon... finally!",
    "hi": "Hi! How you doing? It's me, yeah.",
    "name": "My name is Patrick.",
    "thanks": "Thank you.",
    "thought": "I thought so.",
    "boys": "That's my boys, live it up!",
    "may": "If I may? Thank you.",
    "point": "Point taken.",
    "time": "Thanks for your time.",
    "hug": "I know, I know. You don't know whether to hug me or to hit me.",
    "order": "You're out of order! This whole trial's out of order!",
    "okay": "Oh, okay. Well.",
    "comeon": "Oh, come on.",
    "great": "I'm gonna have a great time.",
    "go": "Can we go?",
    "annoying": "But in my defense, you were being very annoying.",
    "nose": "Yes, I tweaked your nose.",
    "maybe": "Maybe not.",
    "why": "No? Why not?",
    "seen": "Excuse me, have you seen Lisbon?",
    "problem": "No problem.",
    "loony": "You loony bitch!",
}

for folder in (FALLBACK, ROOT / "voice/assets/naparnik"):
    if folder.is_dir():
        file = folder / "sounds.json"
        sounds = json.loads(file.read_text())
        for name in LINES:
            sounds["line_" + name] = {
                "category": "neutral",
                "subtitle": "subtitles.naparnik.line",
                "sounds": [{"name": f"naparnik:{name}1", "attenuation_distance": 16}],
            }
        file.write_text(json.dumps(sounds, indent=2) + "\n")

for name, text in LINES.items():
    speech = subprocess.run(["espeak-ng", "-v", "en-us", "-p", "35", "-s", "155", "--stdout", text], check=True, capture_output=True).stdout
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "-", "-ac", "1", "-ar", "44100", "-c:a", "libvorbis", "-q:a", "3",
                    "-map_metadata", "-1", str(FALLBACK / f"sounds/{name}1.ogg")], input=speech, check=True)
