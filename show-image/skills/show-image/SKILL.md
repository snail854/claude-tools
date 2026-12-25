---
name: show-image
description: 이미지나 영상 파일을 VS Code Claude 채팅창에 바로 띄운다. 그림·사진·캡처·차트·영상을 만들었거나 사용자가 "보여 줘", "띄워 줘"라고 할 때 사용한다.
---

파일을 채팅에 띄우려면 아래 명령을 Bash로 실행한다. 여러 개는 한 번에 넘긴다.

```bash
python3 "${CLAUDE_PLUGIN_ROOT}/show_image.py" <파일> [<파일> ...]
```

- 그림은 이 명령의 실행 항목 아래에 저절로 뜬다. 답변에 이미지 링크를 따로 붙이지 않는다.
- `python3`가 없으면 `python`으로 실행한다.
- Pillow가 없다고 나오면 사용자에게 설치해도 되는지 묻는다. 영상은 ffmpeg도 있어야 한다.
- 「빠져 있음」 알림이 나오면 `python3 "${CLAUDE_PLUGIN_ROOT}/image-viewer/install.py"`를 실행해도 되는지 사용자에게 묻고, 넣은 뒤 `Developer: Reload Window`를 안내한다.
