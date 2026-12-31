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
    "need": "Time. I just need some time.",
    "noidea": "Well, to be honest, I have no idea where I am.",
    "place": "Interesting place. Could do with a little update.",
    "rocket": "Well, it's not rocket surgery.",
    "start": "It's a start.",
    "distracted": "Sorry, I was distracted.",
    "walk": "But I think I'm gonna walk it off. I need to clear my head.",
    "stopping": "Not back. Just stopping by.",
    "fraud": "I don't think you're a fraud. You are a fraud.",
    "talking": "That's what I'm talking about.",
    "guess": "I was just guessing.",
    "see": "It's good to see you.",
    "spell": "Hey. I heard you had a spell. How you feeling now?",
    "visions": "Yeah, visions are a real drag. I know how you feel.",
    "onemore": "Good. One more.",
    "fine": "That's okay. You're doing fine.",
    "well": "You did very well.",
    "howido": "That's how I do it.",
    "congrats": "Congratulations.",
    "different": "Different circumstances.",
    "works": "It doesn't work like that.",
    "alone": "Well, fortunately, they leave me alone.",
    "spirits": "I don't sense any spirits here.",
    "findable": "Well, I'm trying to be more findable these days.",
    "diamond": "I'm in the market for a diamond ring.",
    "house": "Then I'm building a house.",
    "slanty": "The ground is slanty, so it makes the structure look like it's leaning, but it is, in fact, not.",
    "takeover": "Well, thank you for your assistance, folks. I'll take it from here.",
    "pleasure": "My pleasure.",
    "ofcourse": "Of course.",
    "agree": "I agree with you one hundred percent.",
    "haveit": "I want you to have it.",
    "yours": "You can accept it, and you will, because it's yours. I want you to have it.",
    "nogun": "Don't worry. Just kidding. I don't even carry a real gun.",
    "nervous": "I'm glad that's dealt with. I was a little nervous.",
    "chase": "Hard to give up the chase.",
    "revealed": "All will be revealed.",
    "hour": "I need an hour. I need to rest.",
    "gum": "Can I have some of that gum, please?",
    "sorry": "I didn't mean to. I'm sorry.",
    "easy": "You take it easy.",
    "figuring": "Well, it means I'm figuring stuff out.",
}
# How many recordings there are of a line, if it is more than one.
TAKES = {"comeon": 2}

for folder in (FALLBACK, ROOT / "voice/assets/naparnik"):
    if folder.is_dir():
        file = folder / "sounds.json"
        sounds = json.loads(file.read_text())
        for name in LINES:
            sounds["line_" + name] = {
                "category": "neutral",
                "subtitle": "subtitles.naparnik.line",
                "sounds": [{"name": f"naparnik:{name}{take + 1}", "attenuation_distance": 16} for take in range(TAKES.get(name, 1))],
            }
        file.write_text(json.dumps(sounds, indent=2) + "\n")

for name, text in LINES.items():
    speech = subprocess.run(["espeak-ng", "-v", "en-us", "-p", "35", "-s", "155", "--stdout", text], check=True, capture_output=True).stdout
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "-", "-ac", "1", "-ar", "44100", "-c:a", "libvorbis", "-q:a", "3",
                    "-map_metadata", "-1", str(FALLBACK / f"sounds/{name}1.ogg")], input=speech, check=True)
    for take in range(1, TAKES.get(name, 1)):
        (FALLBACK / f"sounds/{name}{take + 1}.ogg").write_bytes((FALLBACK / f"sounds/{name}1.ogg").read_bytes())
