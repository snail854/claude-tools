// 그림·영상을 채팅 옆 창(VS Code 편집 칸)에 띄운다. install.py가 extension.js 끝에 붙인다.
;(() => { try {
  const vscode = require('vscode'), path = require('path'), crypto = require('crypto')
  const dir = vscode.Uri.file(path.join(__dirname, 'resources', 'snail-full'))
  let panel
  const show = (m, chat) => {
    const list = (Array.isArray(m.list) ? m.list : []).filter(i => /^[0-9a-f]+$/.test(i?.hash)).slice(0, 200)
      .map(i => ({ hash: i.hash, name: String(i.name).slice(0, 200), film: i.film === true }))
    if (!list.length) return
    const at = Math.min(list.length - 1, Math.max(0, m.at | 0))
    // 채팅이 왼쪽 막대에 있으면 가운데 편집 칸에, 탭이면 그 오른쪽 칸에
    const from = chat?.panelTab?.viewColumn
    const column = from > 0 ? from + 1 : vscode.ViewColumn.Active
    if (!panel) {
      panel = vscode.window.createWebviewPanel('snailPicture', list[at].name, { viewColumn: column, preserveFocus: true },
        { enableScripts: true, retainContextWhenHidden: true, localResourceRoots: [dir] })
      panel.onDidDispose(() => { panel = undefined })
    }
    const web = panel.webview, nonce = crypto.randomBytes(16).toString('hex')
    const data = JSON.stringify({ base: web.asWebviewUri(dir) + '/', list, at }).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
    panel.title = list.length > 1 ? `그림 ${list.length}개` : list[at].name
    web.html = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${web.cspSource} data:; media-src ${web.cspSource}; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'"></head><body data-snail-pane="${data}"><script nonce="${nonce}" src="${web.asWebviewUri(vscode.Uri.joinPath(dir, 'viewer.js'))}"></script></body></html>`
    // 글 쓰던 채팅 칸에 커서를 그대로 둔다
    panel.reveal(panel.viewColumn === undefined || panel.viewColumn === from ? column : panel.viewColumn, true)
  }
  globalThis.__snailSide = (m, chat) => {
    if (m?.type !== 'snail_side') return false
    try { show(m, chat) } catch (e) { vscode.window.showErrorMessage('옆 창에 못 띄웠어요: ' + (e?.message || e)) }
    return true
  }
} catch (e) { console.error('snail-viewer host', e) } })();
