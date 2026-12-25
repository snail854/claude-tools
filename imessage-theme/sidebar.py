"""왼쪽 세션 목록만 옛 디자인으로 돌리고, 맨 아래 사용량(5-hour limit 등)은 새 디자인 모양으로 남긴다.

apply.py가 부른다.

어떻게:
1. index.js 맨 앞에 짧은 프로그램을 넣어, 세션 목록 창(IS_SESSION_LIST_ONLY)에서만
   body의 data-look="new"를 떼고 data-snail-look="old"를 붙인다. 창 프로그램이 시작할 때
   '새 디자인인가'를 이 표시로 판단하므로, 목록 전체가 옛 디자인으로 그려진다.
   (새 디자인 파일 newLook.css는 옛 디자인 규칙을 전부 품고 있고, 새 규칙은 모두 [data-look=new] 아래라 옛 모양이 그대로 나옴)
2. 맨 아래 사용량 칸을 그리는 함수 몇 개에서만 '새 디자인인가' 판단을 '새 디자인이거나 세션 목록 창이면'으로 바꾼다.
   함수 이름은 Claude 업데이트마다 바뀌므로, 모양(인자 이름·고유 글자)으로 찾는다. 못 찾으면 그 부분은 건너뛰고 알린다.
3. 사용량 칸 모양 규칙([data-look=new] [data-account-footer] 등)을 newLook.css에서 뽑아
   body[data-snail-look=old] 아래로 옮겨 붙인다.
"""
import re
import subprocess
import tempfile
import os

MARK = "/* ==== snail-sessions"

PREFIX = MARK + """: 왼쪽 세션 목록만 옛 디자인 (claude-theme/sidebar.py) */
;(()=>{try{const b=document.body;if(window.IS_SESSION_LIST_ONLY&&b&&b.dataset.look==="new"){b.removeAttribute("data-look");b.setAttribute("data-snail-look","old")}}catch(e){}})();
"""

# 사용량 칸을 그리는 함수: 모양으로 찾음. (이름, 함수 시작 모양, 꼭 있어야 하는지)
FUNCS = [
    ("아래 칸 바꿈 스위치", r"function [\w$]+\(\{collapsed:e,email:t,meter:n,isLimitNear:o=!1,onToggle:r,onViewUsage:a\}\)\{", True),
    ("사용량 값 읽기", r"function [\w$]+\(\{collapsed:e,authStatus:t,resetTimeDisplay:n,onToggle:o,sessions:r,onOpenURL:a\}\)\{", True),
    ("사용량 막대 묶음", r"function [\w$]+\(\{windows:e,nowMs:t,resetTimeDisplay:n\}\)\{", False),
    ("사용량 막대 하나", r"function [\w$]+\(\{label:e,isOneLine:t,utilization:n,resetText:o,timeLeft:r,children:a\}\)\{", False),
    ("막대 이름(5-hour limit)", r"function [\w$]+\(e,t\)\{return %W%\(\)\?[\w$]+\([\w$]+\[e\]\?\?t\):t\}", False),
    ("막대 이름(weekly limit)", r"function [\w$]+\(e\)\{return %W%\(\)\?`\$\{e\} limit`", False),
]
FOOTER_KEYS = ("[data-account-footer", "[data-usage]", "[data-awaited]")


def look_fn(js):
    m = re.findall(r'function ([\w$]+)\(\)\{return [\w$]+\?\?globalThis\.document\?\.body\.dataset\.look==="new"\}', js)
    return m[0] if len(m) == 1 else None


def patch_js(js):
    """원본 index.js → (고친 index.js, 알림 목록). 꼭 필요한 곳을 못 찾으면 사용량 칸은 손대지 않고 목록만 옛 디자인."""
    notes = []
    W = look_fn(js)
    if not W:
        notes.append("'새 디자인인가' 판단 함수를 못 찾음 → 사용량 칸도 옛 모양")
        return PREFIX + js, notes
    # 앞이 이름 글자나 '.'이면 다른 함수(x.w()) → 제외. 단 펼침 표시 '...w()'는 포함
    call = re.compile(r"(?<![\w$])(?:(?<=\.\.\.)|(?<!\.))" + re.escape(W) + r"\(\)")
    repl = f"({W}()||self.IS_SESSION_LIST_ONLY===!0)"
    spans = []
    for name, pat, must in FUNCS:
        ms = list(re.finditer(pat.replace("%W%", re.escape(W)), js))
        if len(ms) != 1:
            notes.append(f"{name}: {'못 찾음' if not ms else '여러 곳'}")
            if must:
                notes.append("→ 사용량 칸은 옛 모양으로 둠")
                return PREFIX + js, notes
            continue
        st = ms[0].start()
        en = js.find("function ", ms[0].end())
        spans.append((st, en if en > 0 else len(js), name))
    out, last = [], 0
    for st, en, name in sorted(spans):
        body = js[st:en]
        n = len(call.findall(body))
        if n == 0:
            notes.append(f"{name}: 바꿀 곳 없음")
        out.append(js[last:st]); out.append(call.sub(repl, body)); last = en
    out.append(js[last:])
    return PREFIX + "".join(out), notes


def footer_css(newlook_orig):
    """새 디자인 파일에서 사용량 칸 모양 규칙만 뽑아 옛 디자인 목록에도 걸리게 옮김."""
    out = []

    def rules(text):
        # (@묶음 머리 또는 None, 선택자, 본문) — @container 한 겹까지만
        res, k = [], 0
        while k < len(text):
            a = text.find("{", k)
            if a < 0:
                break
            sel = text[k:a].strip()
            if sel.startswith("@"):
                depth, j = 1, a + 1
                while depth and j < len(text):
                    if text[j] == "{": depth += 1
                    elif text[j] == "}": depth -= 1
                    j += 1
                for _, s2, b2 in rules(text[a + 1:j - 1]):
                    res.append((sel, s2, b2))
                k = j
            else:
                b = text.find("}", a)
                res.append((None, sel, text[a + 1:b]))
                k = b + 1
        return res
    for at, sel, body in rules(newlook_orig):
        parts = [p.strip() for p in sel.split(",")]
        keep = [p for p in parts if any(key in p for key in FOOTER_KEYS) and "[data-look=new]" in p]
        if not keep:
            continue
        keep = [p.replace("[data-look=new]", "body[data-snail-look=old]", 1) for p in keep]
        rule = ",".join(keep) + "{" + body + "}"
        out.append(f"{at}{{{rule}}}" if at else rule)
    return ("/* ==== snail-sessions: 세션 목록(옛 디자인)의 맨 아래 사용량 칸은 새 디자인 모양으로 (sidebar.py가 newLook.css에서 뽑아 옮김) */\n"
            + "\n".join(out) + "\n" + PLACE_CSS)


# 고친 것
# 1) 겹친 글자: 새 디자인은 'Resets 12월 13일 오전…, ' 부분을 화면에서 숨기고(화면 읽기용으로만 남김) 'in 4h 39m'만 보여 줌.
#    그 숨김 규칙([data-look=new] [data-unseen])은 사용량 칸 이름이 안 붙어 있어 처음에 못 옮겼음 → 사용량 칸 안에서만 옮김
# 2) 자리: 사용량을 맨 아래가 아니라 필터 줄(Active · 2, New group) 바로 아래, 세션 목록 위로.
#    세션 목록을 감싼 두 겹을 '없는 셈'(display: contents)으로 만들어 그 안 줄들을 바깥 세로 줄과 한 줄에 세우고,
#    사용량 칸(원래 순서 1)과 세션 목록(순서 2)의 순서로 끼워 넣음. 'Session manager'를 접으면 원래대로(머리 아래)
PLACE_CSS = """body[data-snail-look=old] [data-account-footer] [data-unseen]{position:absolute;overflow:hidden;clip-path:inset(50%);white-space:nowrap;-webkit-user-select:none;user-select:none;width:1px;height:1px}
body[data-snail-look=old] [class*="sessionsBody_"]:not([class*="sessionsBodyCollapsed_"]):has(> [class*="root_"] > [class*="searchRow_"]){display:contents!important}
body[data-snail-look=old] [class*="sessionsBody_"]:not([class*="sessionsBodyCollapsed_"]) > [class*="root_"]:has(> [class*="searchRow_"]){display:contents!important}
body[data-snail-look=old] [class*="sessionsBody_"]:not([class*="sessionsBodyCollapsed_"]) > [class*="root_"]:has(> [class*="searchRow_"]) > *{margin-left:6px;margin-right:6px}
body[data-snail-look=old] [class*="sessionsBody_"]:not([class*="sessionsBodyCollapsed_"]) > [class*="root_"]:has(> [class*="searchRow_"]) > :first-child{margin-top:6px}
body[data-snail-look=old] [class*="sessionsBody_"]:not([class*="sessionsBodyCollapsed_"]) > [class*="root_"]:has(> [class*="searchRow_"]) > [class*="content_"]{order:2;padding-bottom:6px}
body[data-snail-look=old] [data-account-footer]{order:1;margin:0 6px 4px;border-top:1px solid var(--app-hairline,rgba(128,128,128,.25));border-bottom:1px solid var(--app-hairline,rgba(128,128,128,.25))}
"""


def js_ok(text):
    with tempfile.NamedTemporaryFile("w", suffix=".mjs", delete=False, encoding="utf-8") as f:
        f.write(text); p = f.name
    try:
        r = subprocess.run(["node", "--check", p], capture_output=True, text=True, timeout=120)
        return r.returncode == 0, r.stderr[-400:]
    except FileNotFoundError:
        return True, "node 없음: 문법 확인 건너뜀"
    finally:
        os.unlink(p)
