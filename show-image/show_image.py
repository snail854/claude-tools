#!/usr/bin/env python3
"""채팅창에 이미지를 크게 띄운다. show-image 추가 기능(mod)이 이 출력을 읽어 그린다.

사용: python3 .claude/tools/show_image.py <이미지나 영상> [<이미지나 영상> ...]
영상은 앞부분의 한 장면을 채팅에 띄우고, 누르면 소리까지 재생된다. VS Code는 mp4의 AAC 소리를 못 내서
(공식 webview 문서) 사본의 소리만 mp3로 바꾼다. 원본 영상은 안 건드린다.
채팅창 그림은 한 장에 131,072자, 한 항목에 모두 합쳐 256KB까지다. 넘으면 뒤 그림이 잘린다.
그래서 장마다 작은 판(목록용, 다 합쳐 TOTAL 이하)과 큰 판(채팅용) 둘을 만든다. 원본은 안 건드린다.
그림을 눌렀을 때는 image-viewer가 줄이지 않은 원본 사본(<큰 판 이름>.png)을 띄운다.
"""
import base64, contextlib, hashlib, io, json, os, shutil, subprocess, sys

try:
    from PIL import Image, ImageDraw, ImageOps
except ImportError:
    sys.exit("Pillow가 없습니다. 설치: python3 -m pip install --user pillow")

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "image-viewer"))
import install as viewer

CACHE = os.path.expanduser("~/.cache/claude-show-image")
LIMIT = 130_000  # 한 장 최대 글자 수
VIDEO = (".mp4", ".mov", ".m4v", ".webm", ".mkv", ".avi")
VIDEO_MAX = 80_000_000  # 이보다 큰 영상은 사본을 줄여서 만든다(원격이라 불러오는 데 오래 걸림)
TOTAL = 200_000  # 작은 판을 다 합친 최대 글자 수

def load(path):
    im = ImageOps.exif_transpose(Image.open(path))
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        bg = Image.new("RGBA", im.size, "white")
        im = Image.alpha_composite(bg, im)
    return im.convert("RGB")

def svg(im, limit, sides):
    for side in sides:
        t = im.copy(); t.thumbnail((side, side), Image.LANCZOS)
        for q in (85, 75, 65, 50):
            b = io.BytesIO(); t.save(b, "JPEG", quality=q, optimize=True)
            d = base64.b64encode(b.getvalue()).decode()
            w, h = t.size
            s = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">'
                 f'<image width="{w}" height="{h}" href="data:image/jpeg;base64,{d}"/></svg>')
            if len(s) <= limit:
                return s
    raise ValueError("줄여도 너무 큼")

def save(s):
    out = os.path.join(CACHE, hashlib.sha256(s.encode()).hexdigest()[:20] + ".svg")
    with open(out, "w", encoding="utf-8") as f:
        f.write(s)
    return out

def full(path, im, large):
    """줄이지 않은 원본 사본. 브라우저는 내용으로 형식을 알아보므로 이름은 모두 .png."""
    out = large[:-4] + ".png"
    with Image.open(path) as src:
        kind = src.format
    if kind in ("PNG", "JPEG", "WEBP", "GIF"):
        shutil.copyfile(path, out + ".tmp")
    else:
        im.save(out + ".tmp", "PNG")
    os.replace(out + ".tmp", out)
    return out

def run(*args):
    if not shutil.which(args[0]):
        raise RuntimeError("영상을 띄우려면 ffmpeg를 설치해야 합니다")
    r = subprocess.run(args, capture_output=True)
    if r.returncode:
        raise RuntimeError(r.stderr.decode(errors="replace").strip()[-300:])
    return r.stdout

def digest(f):
    h = hashlib.sha256()
    while b := f.read(1 << 20):
        h.update(b)
    return h.hexdigest()[:20]

def probe(path):
    d = json.loads(run("ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", path))
    v = next(s for s in d["streams"] if s["codec_type"] == "video" and not s.get("disposition", {}).get("attached_pic"))
    a = next((s for s in d["streams"] if s["codec_type"] == "audio"), None)
    return v, a, float(d["format"].get("duration") or 0)

def poster(path, seconds):
    """영상 앞부분의 한 장면에 재생 표시와 길이를 얹는다."""
    png = run("ffmpeg", "-v", "error", "-ss", str(min(1, seconds / 2)), "-i", path, "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-")
    im = Image.open(io.BytesIO(png)).convert("RGB")
    w, h = im.size
    r, cx, cy = min(w, h) // 9, w // 2, h // 2
    top = Image.new("RGBA", im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(top)
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(0, 0, 0, 165))
    d.polygon([(cx - r * .32, cy - r * .5), (cx - r * .32, cy + r * .5), (cx + r * .55, cy)], fill="white")
    text = f"{int(seconds) // 60}:{int(seconds) % 60:02d}"
    s = max(14, min(w, h) // 18); x, y = w - s * 3, h - s * 2
    d.rounded_rectangle((x - s * .3, y - s * .2, x + s * 2.4, y + s * 1.3), s // 3, fill=(0, 0, 0, 165))
    from PIL import ImageFont
    d.text((x, y), text, fill="white", font=ImageFont.load_default(s))
    return Image.alpha_composite(im.convert("RGBA"), top).convert("RGB")

def playable(path, v, a, out):
    """VS Code 창에서 소리까지 나는 사본. 화면은 되도록 그대로 옮기고 소리만 mp3로 바꾼다."""
    if os.path.exists(out):
        return out
    same = v["codec_name"] == "h264" and v.get("pix_fmt") in ("yuv420p", "yuvj420p") and os.path.getsize(path) <= VIDEO_MAX
    video = ["-c:v", "copy"] if same else [
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p",
        "-vf", "scale='trunc(iw*min(1,1920/max(iw,ih))/2)*2':'trunc(ih*min(1,1920/max(iw,ih))/2)*2'"]
    sound = ["-map", f"0:{a['index']}", "-c:a", "libmp3lame", "-b:a", "192k", "-ar", "44100", "-ac", "2"] if a else []
    tmp = out[:-4] + ".part.mp4"
    run("ffmpeg", "-v", "error", "-y", "-i", path, "-map", f"0:{v['index']}", *video, *sound, "-movflags", "+faststart", tmp)
    os.replace(tmp, out)
    return out

for s in (sys.stdout, sys.stderr):
    s.reconfigure(encoding="utf-8")
os.makedirs(CACHE, exist_ok=True)
paths = sys.argv[1:]
each = min(LIMIT, TOTAL // max(1, len(paths)))
bad = 0
fulls = []
for p in paths:
    try:
        film = p.lower().endswith(VIDEO)
        if film:
            v, a, seconds = probe(p)
            im = poster(p, seconds)
            # 장면이 같고 소리나 뒷부분만 다른 영상이 섞이지 않게 영상 내용으로 이름을 가른다
            with open(p, "rb") as f:
                mark = f"<!--{digest(f)}-->"
        else:
            im = load(p)
        small = save(svg(im, each, (720, 560, 440, 360, 280, 200, 140, 90)))
        big = svg(im, LIMIT, (1400, 1200, 1000, 850, 700, 550, 400))
        if film:
            large = save(big.replace("</svg>", mark + "</svg>"))
            fulls += [playable(p, v, a, large[:-4] + ".mp4"), large]
        else:
            large = save(big)
            fulls += [full(p, im, large), large]
    except Exception as e:
        print(f"실패: {p}: {e}", file=sys.stderr); bad = 1; continue
    print(f"SHOW_IMAGE\t{small}\t{large}\t{os.path.basename(p)}")
# 크게 보기가 안 되더라도 채팅 그림은 떠야 하므로 여기서 난 오류는 알리기만 한다.
try:
    with contextlib.redirect_stdout(sys.stderr):
        viewer.share(fulls)
        # 자동으로 다시 넣기가 실패하면 조용히 풀리므로, Claude가 보고 사용자에게 알리게 한다.
        for d in viewer.versions():
            if not all(viewer.state(d)):
                print(f"알림: 그림 크게 보기, 영상 재생, 옆 창 중 빠진 것이 있음({os.path.basename(d)}). 사용자에게 알리고 image-viewer/install.py 확인")
except Exception as e:
    print(f"크게 보기 준비 실패: {e}", file=sys.stderr)
sys.exit(bad)
