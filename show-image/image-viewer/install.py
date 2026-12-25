#!/usr/bin/env python3
"""채팅 그림을 누르면 슬랙처럼 원본을 크게 띄우는 기능을 Claude 확장에 넣고 뺀다.

  python3 install.py          # 빠진 판에만 넣기 (업데이트 뒤 자동 실행도 이것)
  python3 install.py status
  python3 install.py remove   # 빼기
  python3 install.py hook     # 세션 시작 훅용: 새로 넣었거나 문제가 있을 때만 말한다

webview/index.js 끝에 viewer.js를 붙이고, 원본 그림을 resources/snail-full/에 이어 준다(하드링크).
Claude 창은 확장 폴더 안의 그림만 읽을 수 있어서 그렇게 한다.
영상은 Claude 창이 재생을 막아 두어서 extension.js의 허용 목록에 「확장 폴더 안의 영상」 한 가지만 더한다.
VS Code 창을 새로 고쳐야 보인다.
"""
import glob, os, re, shutil, subprocess, sys, tempfile, time

try:
    import fcntl
except ImportError:  # Windows
    fcntl = None

HERE = os.path.dirname(os.path.abspath(__file__))
# VS Code를 그 컴퓨터에서 바로 쓰면 ~/.vscode, 원격(SSH·WSL)이면 접속한 쪽의 ~/.vscode-server
EXT = [os.path.expanduser(f"~/{d}/extensions/anthropic.claude-code-*")
       for d in (".vscode", ".vscode-server", ".vscode-insiders", ".vscode-server-insiders")]
CACHE = os.path.expanduser("~/.cache/claude-show-image")
START, END = "\n/* ==== snail-viewer start ==== */\n", "\n/* ==== snail-viewer end ==== */\n"

# 허용 목록에서 그림 줄: `img-src ${e.cspSource} data:` → 뒤에 media-src를 붙인다
IMG = re.compile(r"`img-src \$\{([\w$]+)\.cspSource\} data:`")
MEDIA = re.compile(r"(`img-src \$\{([\w$]+)\.cspSource\} data:); media-src \$\{\2\.cspSource\}`")

def versions():
    return [d for d in sorted(x for g in EXT for x in glob.glob(g)) if os.path.isfile(os.path.join(d, "webview", "index.js"))]

def read(p):
    with open(p, encoding="utf-8", newline="") as f:
        return f.read()

def strip(t):
    while (a := t.find(START)) >= 0 and (b := t.find(END, a)) >= 0:
        t = t[:a] + t[b + len(END):]
    return t

def allow_media(t):
    if MEDIA.search(t):
        return t
    if len(IMG.findall(t)) != 1:
        raise RuntimeError("영상 허용을 넣을 자리를 못 찾음")
    return IMG.sub(lambda m: m[0][:-1] + "; media-src ${" + m[1] + ".cspSource}`", t)

def state(d):
    """(크게 보기, 영상 재생)이 들어 있는지"""
    return START in read(os.path.join(d, "webview", "index.js")), bool(MEDIA.search(read(os.path.join(d, "extension.js"))))

def link(src, folder):
    """그림 하나를 확장 폴더에서 읽히게 한다."""
    dst = os.path.join(folder, os.path.basename(src))
    if os.path.exists(dst):
        return
    try:
        os.link(src, dst)
    except FileExistsError:
        pass
    except OSError:
        shutil.copyfile(src, dst)

def share(paths):
    """크게 보기를 넣은 판에만 이어 준다. 넣는 일은 install()만 한다."""
    for d in versions():
        if START not in read(os.path.join(d, "webview", "index.js")):
            continue
        folder = os.path.join(d, "resources", "snail-full")
        os.makedirs(folder, exist_ok=True)
        for p in paths:
            link(p, folder)

def settled(js):
    """업데이트로 파일을 푸는 중이면 크기가 멈출 때까지 기다린다."""
    if time.time() - os.path.getmtime(js) > 60 and time.time() - os.path.getctime(js) > 60:
        return True
    last, same = None, 0
    for _ in range(45):
        now = os.path.getsize(js)
        same = same + 1 if now == last else 0
        if same >= 3:
            return True
        last = now; time.sleep(2)
    return False

def write(js, text, suffix=".mjs"):
    """문법이 맞을 때만 한 번에 바꿔 넣는다. 틀리면 Claude 창이 빈 화면이 된다."""
    fd, tmp = tempfile.mkstemp(suffix=suffix, dir=os.path.dirname(js))
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="") as f:
            f.write(text)
        node = shutil.which("node") or next(iter(sorted(glob.glob(os.path.expanduser("~/.nvm/versions/node/*/bin/node")), reverse=True)), None)
        # node가 없는 컴퓨터에서는 확인을 건너뛴다. 붙이는 글은 늘 같고 배포 전에 확인한다.
        if node:
            r = subprocess.run([node, "--check", tmp], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=120)
            if r.returncode:
                raise RuntimeError("문법 오류: " + r.stderr[-300:])
        shutil.copymode(js, tmp)
        os.replace(tmp, js)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)

def install():
    os.makedirs(CACHE, exist_ok=True)
    add = START + read(os.path.join(HERE, "viewer.js")) + END
    bad = 0
    with open(os.path.join(CACHE, ".lock"), "w") as lock:
        if fcntl:
            fcntl.flock(lock, fcntl.LOCK_EX)
        for d in versions():
            js = os.path.join(d, "webview", "index.js")
            try:
                if not read(js).endswith(add):
                    if not settled(js):
                        raise RuntimeError("파일이 계속 바뀜(업데이트 중)")
                    write(js, strip(read(js)) + add)
                    print("넣음:", os.path.basename(d))
            except Exception as e:
                print(f"못 넣음: {os.path.basename(d)}: {e}", file=sys.stderr); bad = 1
            # 따로 잡는다. 영상 쪽이 안 맞아도 그림은 되어야 한다.
            host = os.path.join(d, "extension.js")
            try:
                if not MEDIA.search(read(host)):
                    if not settled(host):
                        raise RuntimeError("파일이 계속 바뀜(업데이트 중)")
                    write(host, allow_media(read(host)), ".cjs")
                    print("영상 재생 넣음:", os.path.basename(d))
            except Exception as e:
                print(f"영상 재생 못 넣음: {os.path.basename(d)}: {e}", file=sys.stderr); bad = 1
        share(glob.glob(os.path.join(CACHE, "*.mp4")) + glob.glob(os.path.join(CACHE, "*.svg")) + glob.glob(os.path.join(CACHE, "*.png")))
    return bad

def main(cmd):
    if cmd == "install":
        return install()
    if cmd == "hook":
        if not versions() or all(all(state(d)) for d in versions()):
            return 0
        bad = install()
        print("그림·영상 크게 보기를 " + ("일부 못 넣었습니다. 위 오류를 사용자에게 알려 주세요." if bad else
              "Claude 확장에 넣었습니다. 사용자에게 명령 팔레트에서 Developer: Reload Window를 한 번 실행하라고 알려 주세요."))
        return 0
    if cmd not in ("status", "remove"):
        sys.exit(__doc__)
    for d in versions():
        js = os.path.join(d, "webview", "index.js"); t = read(js)
        if cmd == "remove" and START in t:
            write(js, strip(t)); shutil.rmtree(os.path.join(d, "resources", "snail-full"), ignore_errors=True)
        host = os.path.join(d, "extension.js"); t = read(host)
        if cmd == "remove" and MEDIA.search(t):
            write(host, MEDIA.sub(lambda m: m[1] + "`", t), ".cjs")
        print(os.path.basename(d), *(f"{n} {'들어 있음' if ok else '없음'}" for n, ok in zip(("그림", "영상"), state(d))))
    return 0

if __name__ == "__main__":
    for s in (sys.stdout, sys.stderr):
        s.reconfigure(encoding="utf-8")
    if sys.argv[1:] == ["hook"]:
        sys.stderr = sys.stdout
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "install"))
