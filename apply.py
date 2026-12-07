#!/usr/bin/env python3
"""VS Code Claude 창 테마 입히기·되돌리기.

Claude 확장의 새 디자인 파일(webview/newLook.css) 끝에 테마 CSS를 덧붙인다.
일하는 중 연출(fx/연출.css, fx/연출.js)도 함께 붙인다: 디자인은 newLook.css 끝, 프로그램은 webview/index.js 끝.
왼쪽 세션 목록은 옛 디자인으로 돌리고 맨 아래 사용량 칸만 새 모양으로 둔다(sidebar.py).
원본은 같은 폴더에 .orig 로 한 번만 보관하고, 입힐 때마다 원본에서 새로 만든다.

  python3 apply.py list              # 쓸 수 있는 테마
  python3 apply.py status            # 확장 판마다 지금 입혀진 테마
  python3 apply.py apply imessage    # 테마 + 일하는 중 연출 입히기 (모든 판)
  python3 apply.py apply imessage --no-fx   # 일하는 중 연출 빼고
  python3 apply.py apply imessage --new-list   # 왼쪽 세션 목록도 새 디자인 그대로
  python3 apply.py restore           # 원래대로

입힌 뒤에는 VS Code에서 Claude 탭을 새로 열거나 창을 새로 고쳐야 보인다.
"""
import glob
import os
import shutil
import sys

import sidebar

HERE = os.path.dirname(os.path.abspath(__file__))
THEMES = os.path.join(HERE, "themes")
# VS Code를 그 컴퓨터에서 바로 쓰면 ~/.vscode, 원격(SSH·WSL)으로 접속하면 접속한 쪽의 ~/.vscode-server
EXT_GLOBS = [os.path.expanduser(f"~/{d}/extensions/anthropic.claude-code-*")
             for d in (".vscode", ".vscode-server", ".vscode-insiders", ".vscode-server-insiders")]
MARK = "/* ==== snail-theme:"
FX_CSS = os.path.join(HERE, "fx", "연출.css")
FX_JS = os.path.join(HERE, "fx", "연출.js")
JS_MARK = "/* ==== snail-fx"


def targets():
    out = []
    for d in sorted(x for g in EXT_GLOBS for x in glob.glob(g)):
        css = os.path.join(d, "webview", "newLook.css")
        if os.path.isfile(css):
            out.append(css)
    return out


def current_theme(css):
    with open(css, encoding="utf-8") as f:
        text = f.read()
    i = text.rfind(MARK)
    if i < 0:
        return None
    return text[i + len(MARK):].split("*/", 1)[0].strip()


def ensure_backup(css):
    orig = css + ".orig"
    if not os.path.exists(orig):
        if current_theme(css):
            sys.exit(f"원본 보관본이 없는데 테마가 이미 들어가 있음: {css}")
        shutil.copy2(css, orig)
    return orig


def cmd_list():
    for p in sorted(glob.glob(os.path.join(THEMES, "*.css"))):
        print(os.path.splitext(os.path.basename(p))[0])


def cmd_status():
    for css in targets():
        ver = css.split("anthropic.claude-code-")[1].split("/")[0]
        js = os.path.join(os.path.dirname(css), "index.js")
        with open(js, encoding="utf-8") as f:
            jt = f.read()
        fx = JS_MARK in jt
        side = sidebar.MARK in jt
        print(f"{ver}: {current_theme(css) or '원래 디자인'}{' + 일하는 중 연출' if fx else ''}{' + 왼쪽 목록 옛 디자인' if side else ''}")


def js_backup(js):
    orig = js + ".orig"
    if not os.path.exists(orig):
        with open(js, encoding="utf-8") as f:
            t = f.read()
            if JS_MARK in t or sidebar.MARK in t:
                sys.exit(f"원본 보관본이 없는데 연출 프로그램이 이미 들어가 있음: {js}")
        shutil.copy2(js, orig)
    return orig


def cmd_apply(name, fx=True, oldlist=True):
    theme_path = os.path.join(THEMES, name + ".css")
    if not os.path.isfile(theme_path):
        sys.exit(f"테마 없음: {name} (list로 확인)")
    with open(theme_path, encoding="utf-8") as f:
        theme = f.read()
    fx_css = fx_js = ""
    if fx:
        with open(FX_CSS, encoding="utf-8") as f:
            fx_css = "\n" + f.read()
        with open(FX_JS, encoding="utf-8") as f:
            fx_js = f.read()
    for css in targets():
        orig = ensure_backup(css)
        with open(orig, encoding="utf-8") as f:
            base = f.read()
        side_css = ("\n" + sidebar.footer_css(base)) if oldlist else ""
        with open(css, "w", encoding="utf-8") as f:
            f.write(base.rstrip("\n") + f"\n{MARK} {name} */\n" + theme + fx_css + side_css)
        js = os.path.join(os.path.dirname(css), "index.js")
        done = []
        if fx or oldlist:
            jorig = js_backup(js)
            with open(jorig, encoding="utf-8") as f:
                jbase = f.read()
            out = jbase
            if oldlist:
                out, notes = sidebar.patch_js(jbase)
                done.append("왼쪽 목록 옛 디자인" + (f" (알림: {'; '.join(notes)})" if notes else ""))
            if fx:
                out = out.rstrip("\n") + "\n" + fx_js
                done.append("일하는 중 연출")
            ok, err = sidebar.js_ok(out)
            if not ok:
                print(f"!! 고친 프로그램 파일에 문법 오류 → 프로그램 파일은 원본으로 둠: {err}")
                out, done = jbase, []
            with open(js, "w", encoding="utf-8") as f:
                f.write(out)
        elif os.path.exists(js + ".orig"):
            shutil.copy2(js + ".orig", js)
        print(f"입힘: {' + '.join([name] + done)} → {os.path.dirname(css)}")


def cmd_restore():
    for css in targets():
        orig = css + ".orig"
        js = os.path.join(os.path.dirname(css), "index.js")
        if os.path.exists(js + ".orig"):
            shutil.copy2(js + ".orig", js)
        if os.path.exists(orig):
            shutil.copy2(orig, css)
            print(f"되돌림: {css}")
        else:
            print(f"보관본 없음(손대지 않은 판): {css}")


if __name__ == "__main__":
    args = sys.argv[1:]
    if not args or args[0] in ("-h", "--help"):
        print(__doc__)
    elif args[0] == "list":
        cmd_list()
    elif args[0] == "status":
        cmd_status()
    elif args[0] == "apply" and 2 <= len(args) <= 4:
        cmd_apply(args[1], fx="--no-fx" not in args, oldlist="--new-list" not in args)
    elif args[0] == "restore":
        cmd_restore()
    else:
        sys.exit(__doc__)
