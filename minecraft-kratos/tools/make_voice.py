"""Puts his recordings where the mod looks for them: python3 tools/make_voice.py <folder with the clips>

The folder holds words/<name>.wav (one take each, names as in Voice.java), shouts/<name>_<number>.wav (as many takes as there are) and
axe/<name>_<number>.wav (names as in Steel.java).
They go to voice/assets/kratos, which is not part of the repository. It checks that nothing is missing and that Voice.java and Steel.java know how long they are.
"""
import array
import json
import math
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'voice', 'assets', 'kratos')
JAVA = os.path.join(HERE, '..', 'src', 'main', 'java', 'dev', 'kratos', 'entity', 'Voice.java')
source = sys.argv[1]
os.makedirs(os.path.join(OUT, 'sounds'), exist_ok=True)
for old in os.listdir(os.path.join(OUT, 'sounds')):
    os.remove(os.path.join(OUT, 'sounds', old))
code = open(JAVA, encoding='utf-8').read()
sounds, trouble = {}, []


def seconds(path):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path], capture_output=True, text=True).stdout)


def ogg(path, name):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', path, '-ac', '1', '-ar', '44100', '-c:a', 'libvorbis', '-q:a', '9', '-map_metadata', '-1', os.path.join(OUT, 'sounds', name + '.ogg')], check=True)


def lips(path, name, wide):
    """How wide his mouth is open, twenty times a second, from 0 to 9: as loud as what comes out of it."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', '8000', '-af', 'highpass=f=160,lowpass=f=2600', '-f', 's16le', '-'], capture_output=True).stdout
    wave = array.array('h', raw)
    step = 400
    loud = [math.sqrt(sum(v * v for v in wave[i:i + step]) / step) for i in range(0, max(1, len(wave) - step // 2), step)]
    full = sorted(loud)[int(len(loud) * 0.92)] or 1
    MOUTH['sounds/%s.ogg' % name] = ''.join(str(min(9, round(9 * wide * min(1.0, max(0.0, (v / full - 0.07) / 0.93)) ** 0.75))) for v in loud)


MOUTH = {}
for name, text, ticks, volume in re.findall(r'^    ([A-Z_]+)\((?:"([^"]+)", )?(\d+), ([\d.]+)F\)', code, re.M):
    key, ticks = name.lower(), int(ticks)
    if text:
        takes = [os.path.join(source, 'words', key + '.wav')]
    else:
        folder = os.path.join(source, 'shouts')
        takes = sorted(os.path.join(folder, f) for f in os.listdir(folder) if re.fullmatch(key + r'_\d+\.wav', f)) if os.path.isdir(folder) else []
    takes = [t for t in takes if os.path.exists(t)]
    if not takes:
        trouble.append('nothing for ' + name)
        continue
    longest = max(seconds(t) for t in takes)
    if text and abs(longest * 20 - ticks) > 3 or not text and longest * 20 > ticks + 6:
        trouble.append('%s lasts %.1f ticks and Voice.java says %d' % (name, longest * 20, ticks))
    files = []
    for i, take in enumerate(takes):
        ogg(take, key + (str(i + 1) if len(takes) > 1 else ''))
        if key not in ('flesh', 'stab', 'blast'):
            lips(take, key + (str(i + 1) if len(takes) > 1 else ''), 0.72 if text else 0.55 if key in ('light', 'effort') else 1.0)
        files.append({'name': 'kratos:' + key + (str(i + 1) if len(takes) > 1 else ''), 'attenuation_distance': 24})
    sounds['voice.' + key] = {'subtitle': 'subtitles.kratos.' + (key if text else {'flesh': 'flesh', 'stab': 'flesh', 'blast': 'blast'}.get(key, 'shout')), 'sounds': files}
axe = os.path.join(source, 'axe')
RUNES = 'HEL TEMPEST WRATH ANVIL HELHEIM THAMUR BITE FOG SKADI LANCE ASCENT RAKE ROAR STORM'.split()
for name, ticks in re.findall(r'^    ([A-Z]+)\((\d+), [\d.]+F\)', open(JAVA.replace('Voice.java', 'Steel.java'), encoding='utf-8').read(), re.M):
    key = name.lower()
    takes = sorted(os.path.join(axe, f) for f in os.listdir(axe) if re.fullmatch(key + r'_\d+\.wav', f)) if os.path.isdir(axe) else []
    if not takes:
        trouble.append('nothing for ' + name)
        continue
    longest = max(seconds(t) for t in takes) * 20
    if not int(ticks) - 8 < longest <= int(ticks) + 1:
        trouble.append('%s lasts %.1f ticks and Steel.java says %s' % (name, longest, ticks))
    for i, take in enumerate(takes):
        ogg(take, 'axe_' + key + str(i + 1))
    sounds['axe.' + key] = {'subtitle': 'subtitles.kratos.' + (key if name in RUNES else 'blades' if name in ('BLADE', 'LASH', 'CRASH') else 'call' if name == 'CALL' else 'olympus' if name in ('SWORD', 'GLORY', 'SUMMON') else 'axe'), 'sounds': [{'name': 'kratos:axe_' + key + str(i + 1), 'attenuation_distance': 24} for i in range(len(takes))]}
with open(os.path.join(OUT, 'lips.json'), 'w', encoding='utf-8') as f:
    json.dump(MOUTH, f, indent=0)
with open(os.path.join(OUT, 'sounds.json'), 'w', encoding='utf-8') as f:
    json.dump(sounds, f, indent=1)
print(len(sounds), 'sounds,', sum(len(s['sounds']) for s in sounds.values()), 'recordings')
print('\n'.join(trouble) or 'nothing is missing')
