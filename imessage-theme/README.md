# VS Code Claude 창 아이메시지 테마

VS Code의 Claude Code 확장 창을 아이메시지처럼 바꿉니다. Claude가 일하는 동안 대화창 뒤에서 움직이는 연출 일곱 가지도 함께 넣습니다.

- 대화: 내 말은 파란 말풍선, Claude 답은 회색 말풍선, 유리 느낌 입력창
- 일하는 중 연출: 창 왼쪽 위 동그란 버튼을 누르면 모닥불, 타자 불꽃, 하이퍼스페이스, 오로라, 번개 폭풍, 심해, 대장간, 끄기 중에서 고릅니다. Claude가 일할 때만 움직입니다.
- 왼쪽 세션 목록: 옛 디자인으로 돌리고, 사용량 막대(5-hour limit 등)만 새 디자인 모양으로 필터 줄 아래에 둡니다.

Anthropic이 만든 것이 아닙니다. Claude Code 확장 파일을 직접 고치는 방식이니, 약관에 비춰 괜찮은지는 각자 판단해서 쓰세요.

## 준비

1. Python 3
2. VS Code 사용자 설정(settings.json)에 아래 한 줄을 넣고 창을 새로 고침합니다. Claude 창 새 디자인이 켜져 있어야 테마가 보입니다.
   ```json
   "claudeCode.newLook": true
   ```

## 쓰는 법

이 `imessage-theme` 폴더로 들어가서, Claude Code 확장이 깔린 컴퓨터에서 실행합니다. VS Code를 SSH나 WSL로 원격 접속해서 쓰면 원격 쪽에서 실행합니다. Windows에서는 `python3` 대신 `python`이나 `py`일 수 있습니다.

```bash
python3 apply.py apply imessage            # 테마 + 연출 입히기
python3 apply.py apply imessage --no-fx    # 연출 없이 테마만
python3 apply.py apply imessage --new-list # 왼쪽 세션 목록은 새 디자인 그대로
python3 apply.py status                    # 지금 입혀진 상태
python3 apply.py restore                   # 원래대로
```

입힌 뒤에는 명령 팔레트에서 `Developer: Reload Window`를 실행해야 보입니다.

## 알아 둘 것

- 처음 입힐 때 원본 파일을 `.orig`로 보관합니다. `restore`로 언제든 원래대로 돌아갑니다.
- 확장이 업데이트되면 새 판에는 테마가 없습니다. 다시 `apply`를 실행하세요.
- 확장 2.1.337 판에서 만들고 확인했습니다. 판이 다르면 화면 부품 이름이 바뀌어 일부가 안 먹을 수 있습니다.
