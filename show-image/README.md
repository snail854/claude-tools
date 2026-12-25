# 채팅에 그림·영상 띄우고 크게 보기

VS Code Claude 채팅창에 그림과 영상을 바로 띄웁니다. 누르면 슬랙처럼 원본이 크게 뜹니다.

| 하고 싶은 것 | 방법 |
|---|---|
| 크게 보기 | 그림이나 영상을 누르기 |
| 보면서 채팅 치기 | 마우스를 올리면 뜨는 「옆 창에 띄우기」 누르기 |
| 확대·축소 | 휠 돌리기 |
| 옮겨 보기 | 확대한 뒤 끌기 |
| 다음 그림 | ←→ 또는 양옆 화살표 |
| 그림 복사 | `Cmd+C` / `Ctrl+C` |
| 영상 멈춤·재생 | 스페이스바 |
| 닫기 | `Esc`, X, 바깥쪽 누르기 |

## 설치

먼저 필요한 것: Python 3.8 이상, Pillow. 영상도 띄우려면 ffmpeg.

```bash
python3 -m pip install --user pillow
```

터미널에서 아래 한 줄을 실행합니다. VS Code를 SSH나 WSL로 원격 접속해서 쓰면 원격 쪽 터미널에서 실행합니다.

```bash
claude plugin install show-image --marketplace snail854/claude-tools
```

터미널에 `claude` 명령이 없으면 VS Code Claude 채팅창에서 `/plugin`을 열어 `snail854/claude-tools`을 마켓플레이스로 더하고 show-image를 설치합니다.

그다음 VS Code에서:

1. 명령 팔레트(`Cmd+Shift+P` / `Ctrl+Shift+P`)에서 `Developer: Reload Window`를 실행합니다.
2. Claude 새 대화를 엽니다. 이때 크게 보기 기능이 확장에 들어갑니다.
3. `Developer: Reload Window`를 한 번 더 실행합니다.
4. Claude에게 "이 그림 채팅에 띄워 줘"라고 말합니다.

## 알아 둘 것

- Anthropic이 만든 것이 아닙니다. **설치하면 컴퓨터에 깔린 Claude Code 확장 파일 두 개를 고칩니다.** `webview/index.js` 앞뒤에 크게 보기 프로그램을 붙입니다. `extension.js`에는 확장 폴더 안의 영상 재생 허용과 옆 창을 여는 프로그램을 더합니다. 약관에 비춰 괜찮은지는 각자 판단해서 쓰세요.
- 확장이 업데이트되면 기능이 빠집니다. 다음에 새 대화를 열 때 저절로 다시 넣고, 창을 새로 고치라고 알려 줍니다.
- 띄운 그림과 영상의 사본이 `~/.cache/claude-show-image`에 쌓입니다. 필요 없으면 지워도 됩니다.
- 띄운 파일은 그 컴퓨터 안에만 있습니다. 밖으로 보내지 않습니다.
- Linux(WSL)에 맥 VS Code로 접속한 환경, 확장 2.1.358에서 확인했습니다. 맥과 윈도우에서 바로 쓰는 경우는 아직 확인하지 못했습니다.

## 최신으로 올리기

```bash
claude plugin marketplace update claude-tools
claude plugin update show-image@claude-tools
```

그다음 새 대화를 열고 `Developer: Reload Window`를 실행합니다.

## 지우기

확장에서 먼저 빼고 플러그인을 지웁니다. 순서가 바뀌면 확장에 기능이 남습니다. 가장 쉬운 방법은 Claude에게 "show-image 플러그인의 install.py를 remove로 실행해 줘"라고 말하는 것입니다. 그다음:

```bash
claude plugin uninstall show-image@claude-tools
```
