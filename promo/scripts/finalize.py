"""Loudness-normalise a rendered film for web delivery (measured gain + transparent peak limiter, video copied).

    python3 scripts/finalize.py out/equalvoice-promo.mp4   # writes the file in place via a temp file

Target: -16 LUFS integrated, ceiling -1.5 dBFS. One constant gain keeps the mix balance; a latency-compensated
limiter catches the few transient peaks, so SFX timing does not move (SPEC.md §7 re-measures the offset).
"""
import json, os, re, subprocess, sys

src = sys.argv[1]
I, TP, LRA = -16.0, -1.5, 11.0
p1 = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', src, '-af', f'loudnorm=I={I}:TP={TP}:LRA={LRA}:print_format=json', '-f', 'null', '-'],
                    capture_output=True, text=True).stderr
m = json.loads(re.findall(r'\{[^{}]*\}', p1, re.S)[-1])
gain = I - float(m['input_i'])
af = f"volume={gain:.2f}dB,alimiter=limit={10 ** (TP / 20):.4f}:attack=5:release=60:level=false:latency=true"
tmp = src + '.norm.mp4'
subprocess.run(['ffmpeg', '-hide_banner', '-v', 'error', '-y', '-i', src, '-c:v', 'copy', '-af', af, '-c:a', 'aac', '-b:a', '320k',
                '-movflags', '+faststart', tmp], check=True)
os.replace(tmp, src)
print(f"{src}: input {m['input_i']} LUFS / {m['input_tp']} dBTP, gain {gain:+.2f} dB -> target {I} LUFS")
