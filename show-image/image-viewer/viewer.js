// 그림을 누르면 원본을 창 위에 크게 띄운다(슬랙 방식). install.py가 Claude 창 프로그램 끝에 붙인다.
// show-image가 그림 설명(alt) 끝에 [[snail-full:<이름표>:<묶음>]]을 적고, 원본은 확장 폴더 resources/snail-full/에 있다.
;(() => { try {
  if (window.__snailViewer) return
  window.__snailViewer = true
  const TAG = /\s*\[\[snail-full:([0-9a-f]+):([\w-]+)\]\]$/
  const FILM = /\.(mp4|mov|m4v|webm|mkv|avi)$/i
  // 옆 창에서는 확장(host.js)이 볼 것을 적어 준다
  const pane = document.body?.dataset.snailPane && JSON.parse(document.body.dataset.snailPane)
  const own = document.querySelector('link[href*="/webview/index.js"],script[src*="/webview/index.js"]')
  if (!own && !pane) return
  const base = pane ? pane.base : new URL('../resources/snail-full/', own.href || own.src).href.split('?')[0]
  const info = img => { const m = TAG.exec(img.alt || ''); return m && { hash: m[1], group: m[2], name: img.alt.replace(TAG, ''), low: img.src, film: FILM.test(img.alt.replace(TAG, '')) } }
  let close

  const css = `
  .snv{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.62);display:flex;padding:28px 22px;box-sizing:border-box;font:13px var(--vscode-chat-font-family,sans-serif);color:#eee}
  .snv.pane{padding:0;background:#1a1d21}
  .snv.pane .snv-box{border:0;border-radius:0;box-shadow:none}
  .snv .snv-side{font-size:12px;height:28px;border:1px solid rgba(255,255,255,.22);white-space:nowrap}
  .snv *{box-sizing:border-box}
  .snv-box{position:relative;flex:1;min-width:0;display:flex;flex-direction:column;border-radius:10px;overflow:hidden;background:#1a1d21;border:1px solid rgba(255,255,255,.14);box-shadow:0 18px 60px rgba(0,0,0,.6);outline:none}
  .snv-bar{display:flex;align-items:center;gap:8px;padding:8px 10px 8px 14px;flex:none;min-height:44px}
  .snv-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
  .snv-stage{position:relative;flex:1;min-height:0;overflow:hidden;background:#111316;touch-action:none}
  .snv-stage img{position:absolute;max-width:none;max-height:none;user-select:none;-webkit-user-drag:none}
  .snv-stage video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;outline:none}
  .snv button{appearance:none;border:0;border-radius:6px;min-width:32px;height:32px;padding:0 8px;background:transparent;color:#eee;font:inherit;font-size:16px;cursor:pointer}
  .snv button:hover{background:rgba(255,255,255,.14)}
  .snv button:focus-visible,.snv input:focus-visible{outline:2px solid #1d9bd1}
  .snv .snv-go{position:absolute;top:50%;margin-top:-20px;width:40px;height:40px;border-radius:50%;background:rgba(20,22,25,.85);z-index:1}
  .snv .snv-go:hover{background:#000}
  .snv input{width:110px;accent-color:#1d9bd1}
  .snv-msg{position:absolute;left:0;right:0;top:12px;text-align:center;pointer-events:none;z-index:1}
  .snv-msg span{display:inline-block;padding:6px 14px;border-radius:16px;background:rgba(0,0,0,.82);color:#fff}`

  const el = (tag, cls, props) => Object.assign(document.createElement(tag), { className: cls || '' }, props)

  function open(list, at) {
    close?.()
    const before = document.activeElement
    const root = el('div', pane ? 'snv pane' : 'snv'), style = el('style', '', { textContent: css })
    const box = el('div', 'snv-box', { tabIndex: -1 })
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true')
    const top = el('div', 'snv-bar'), name = el('div', 'snv-name'), x = el('button', '', { textContent: '✕', title: '닫기 (Esc)' })
    const stage = el('div', 'snv-stage'), msg = el('div', 'snv-msg')
    const foot = el('div', 'snv-bar'), fitB = el('button', '', { textContent: '⟲', title: '화면에 맞추기' })
    const minus = el('button', '', { textContent: '−', title: '작게' }), plus = el('button', '', { textContent: '+', title: '크게' })
    const bar = el('input', '', { type: 'range', min: 0, max: 100, step: 1, title: '확대' }), pct = el('span')
    const side = el('button', 'snv-side', { textContent: '옆 창에 띄우기', onclick: () => { if (beside(list, at)) close() } })
    top.append(name, ...(pane ? [] : window.__snailApi ? [side, x] : [x])); foot.append(fitB, minus, bar, plus, pct); box.append(top, stage, foot); root.append(style, box)
    let img, film, zoom = 1, cx = 0, cy = 0, nw = 0, nh = 0, turn = 0

    const size = () => ({ w: stage.clientWidth, h: stage.clientHeight })
    // zoom 1 = 전체가 보이는 크기. 가장 크게는 원본의 3배까지.
    const fit = () => { const s = size(); return Math.min((s.w - 16) / nw, (s.h - 16) / nh, 1) }
    const most = () => Math.max(4, 3 / fit())
    const paint = () => {
      if (!nw) return
      const s = size(), k = fit() * zoom, w = nw * k, h = nh * k
      const limX = Math.max(0, (w - s.w) / 2), limY = Math.max(0, (h - s.h) / 2)
      cx = Math.min(limX, Math.max(-limX, cx)); cy = Math.min(limY, Math.max(-limY, cy))
      Object.assign(img.style, { width: w + 'px', height: h + 'px', left: (s.w - w) / 2 + cx + 'px', top: (s.h - h) / 2 + cy + 'px', cursor: zoom > 1 ? 'grab' : 'zoom-in' })
      bar.value = 100 * Math.log(zoom) / Math.log(most()); pct.textContent = Math.round(k * 100) + '%'
    }
    const zoomTo = (z, px, py) => {
      if (!nw) return
      z = Math.min(most(), Math.max(1, z))
      const s = size(), dx = (px ?? s.w / 2) - s.w / 2, dy = (py ?? s.h / 2) - s.h / 2, r = z / zoom
      cx = dx - (dx - cx) * r; cy = dy - (dy - cy) * r; zoom = z; paint()
    }
    const stop = () => { if (film) { film.pause(); film.removeAttribute('src'); film.load(); film.remove(); film = undefined } }
    const play = (it, mine) => {
      film = el('video', '', { controls: true, playsInline: true, src: base + it.hash + '.mp4' })
      film.onloadeddata = () => { if (mine === turn) msg.replaceChildren() }
      film.onerror = () => { if (mine === turn) msg.textContent = '영상을 못 불러왔어요 (' + (film?.error?.message || film?.error?.code || '') + ')' }
      stage.append(film, msg)
      // 저절로 재생이 막히면 재생 단추를 누르면 된다
      film.play().catch(() => {})
    }
    const show = i => {
      at = (i + list.length) % list.length
      const it = list[at], mine = ++turn
      name.textContent = list.length > 1 ? `${it.name}  (${at + 1}/${list.length})` : it.name
      box.setAttribute('aria-label', it.name)
      stop(); img?.remove(); img = undefined; nw = 0; zoom = 1; cx = cy = 0
      msg.textContent = '불러오는 중'
      foot.style.visibility = it.film ? 'hidden' : ''
      if (it.film) { play(it, mine); return }
      img = el('img', '', { alt: it.name, draggable: false }); img.style.width = '0'
      stage.append(img, msg)
      // 원본이 없으면(예전에 띄운 그림) 줄인 사진, 그것도 없으면 지금 화면에 보이는 그림
      const from = [base + it.hash + '.png', base + it.hash + '.svg', it.low].filter(Boolean)
      const next = () => { const s = from.shift(); if (s) img.src = s; else msg.textContent = '그림을 못 불러왔어요' }
      img.onload = () => { if (mine !== turn) return; msg.textContent = ''; nw = img.naturalWidth; nh = img.naturalHeight; paint() }
      img.onerror = () => { if (mine === turn) next() }
      next()
    }
    if (list.length > 1) for (const [t, d, side, tip] of [['←', -1, 'left', '이전'], ['→', 1, 'right', '다음']]) {
      const b = el('button', 'snv-go', { textContent: t, title: tip, onclick: () => show(at + d) }); b.style[side] = '12px'; stage.append(b)
    }

    let drag, moved = false
    stage.onpointerdown = e => { if (e.button || film || e.target.closest('button')) return; drag = { x: e.clientX - cx, y: e.clientY - cy, sx: e.clientX, sy: e.clientY, on: e.target === img }; moved = false; stage.setPointerCapture(e.pointerId) }
    stage.onpointermove = e => { if (!drag) return; if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 4) moved = true; if (moved) { cx = e.clientX - drag.x; cy = e.clientY - drag.y; paint() } }
    stage.onpointercancel = () => { drag = undefined }
    stage.onpointerup = e => {
      if (!drag) return
      const { on } = drag; drag = undefined
      if (moved || !on) return
      const r = stage.getBoundingClientRect()
      // 한 번 누르면 원본 크기(작은 그림은 2배), 다시 누르면 전체 보기
      zoomTo(zoom > 1 ? 1 : Math.max(2, 1 / fit()), e.clientX - r.left, e.clientY - r.top)
    }
    stage.addEventListener('wheel', e => {
      e.preventDefault()
      if (film) return
      const r = stage.getBoundingClientRect()
      // 휠은 늘 확대·축소다. 옮겨 보는 것은 끌기로 한다. 마우스 한 칸에 1.3배쯤.
      const d = e.deltaY * (e.deltaMode ? 16 : 1)
      if (d) zoomTo(zoom * Math.exp(-Math.max(-26, Math.min(26, d)) * 0.01), e.clientX - r.left, e.clientY - r.top)
    }, { passive: false })
    bar.oninput = () => zoomTo(most() ** (bar.value / 100))
    minus.onclick = () => zoomTo(zoom / 1.4); plus.onclick = () => zoomTo(zoom * 1.4)
    fitB.onclick = () => zoomTo(1); x.onclick = () => close()
    let out = false
    root.addEventListener('pointerdown', e => { out = e.target === root })
    root.addEventListener('click', e => { if (out && e.target === root) close() })

    const keys = e => {
      const f = { Escape: () => pane || close(), ArrowLeft: () => list.length > 1 && show(at - 1), ArrowRight: () => list.length > 1 && show(at + 1), '+': () => zoomTo(zoom * 1.4), '=': () => zoomTo(zoom * 1.4), '-': () => zoomTo(zoom / 1.4), 0: () => zoomTo(1), ' ': film && e.target.tagName !== 'BUTTON' && (() => film.paused ? film.play() : film.pause()) }[e.key]
      if (e.key === 'Tab') {
        const all = [...box.querySelectorAll('button,input,video')].filter(n => getComputedStyle(n).visibility !== 'hidden'), i = all.indexOf(document.activeElement)
        all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus()
        e.preventDefault(); e.stopImmediatePropagation(); return
      }
      // 한글 입력 상태에서는 글자가 'ㅊ'으로 와서 자판 자리로 본다
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.code === 'KeyC') { onCopy(e); return }
      if (e.metaKey || e.ctrlKey || e.altKey) return
      // 영상 한 편이면 ←→는 5초 앞뒤로
      if (film && list.length === 1 && /^Arrow(Left|Right)$/.test(e.key)) { film.currentTime += e.key === 'ArrowLeft' ? -5 : 5; e.preventDefault(); e.stopImmediatePropagation(); return }
      if (f && !(e.target === bar && e.key.startsWith('Arrow'))) { e.preventDefault(); f() }
      e.stopImmediatePropagation()
    }
    let copyAt = 0, hide
    const say = (text, ms = 1600) => {
      clearTimeout(hide)
      msg.replaceChildren(el('span', '', { textContent: text }))
      hide = setTimeout(() => msg.replaceChildren(), ms)
    }
    // 원본 크기 그대로 복사한다. 화면의 그림은 그대로 읽을 수 없어서 읽기 허용(crossOrigin)으로 한 번 더 부른다.
    const pixels = src => new Promise((ok, no) => {
      const i = new Image()
      i.crossOrigin = 'anonymous'; i.onerror = () => no(new Error('load'))
      i.onload = () => {
        const c = el('canvas', '', { width: i.naturalWidth, height: i.naturalHeight })
        c.getContext('2d').drawImage(i, 0, 0)
        c.toBlob(b => b ? ok(b) : no(new Error('blob')), 'image/png')
      }
      i.src = src
    })
    const copy = async () => {
      if (film) { say('영상은 복사가 안 돼요'); return }
      if (!nw || Date.now() - copyAt < 500) return
      copyAt = Date.now()
      say('복사하는 중', 15000)
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': pixels(img.src) })])
        say('복사됐어요')
      } catch (e) { console.error('snail-viewer copy', e); say('복사 못 했어요: ' + (e?.message || e)) }
    }
    // 단축키와 메뉴의 「복사」 둘 다 받는다
    const onCopy = e => { e.preventDefault(); e.stopImmediatePropagation(); copy() }
    const watch = new ResizeObserver(paint)
    close = () => { close = undefined; turn++; stop(); watch.disconnect(); clearTimeout(hide); window.removeEventListener('keydown', keys, true); window.removeEventListener('copy', onCopy, true); root.remove(); before?.focus?.({ preventScroll: true }) }
    window.addEventListener('keydown', keys, true); window.addEventListener('copy', onCopy, true)
    document.body.append(root); watch.observe(stage); show(at)
    // 옆 창은 누르기 전까지 커서를 가져가지 않는다. 채팅을 치던 중일 수 있다
    if (!pane) box.focus()
  }

  const beside = (list, at) => {
    if (!window.__snailApi) return false
    window.__snailApi.postMessage({ type: 'snail_side', at, list: list.map(({ hash, name, film }) => ({ hash, name, film })) })
    return true
  }
  const together = img => {
    const imgs = [...document.querySelectorAll('img[alt*="[[snail-full:"]')].filter(n => info(n)?.group === info(img).group)
    return [imgs.map(info), Math.max(0, imgs.indexOf(img))]
  }

  if (pane) { document.documentElement.style.height = '100%'; open(pane.list, pane.at); return }

  // 그림 위에는 빈 글자 링크가 덮여 있다. Claude 창은 그 링크를 <button title="file:///...">으로 그린다.
  // 말풍선이 뜨면 title이 옮겨질 수 있어서, 덮인 글자가 빈 글자뿐인지로 알아본다
  const under = e => {
    const at = e.target
    const blank = /^[\s\u200b]*\u200b[\s\u200b]*$/.test(at.closest?.('a,button')?.textContent || '')
    if (!TAG.test(at.alt || '') && !blank) return
    return [...document.querySelectorAll('img[alt*="[[snail-full:"]')].find(n => {
      const r = n.getBoundingClientRect()
      return TAG.test(n.alt) && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
    })
  }

  // 마우스를 올리면 그림 오른쪽 위에 「옆 창에 띄우기」
  const tip = el('button', '', { type: 'button', textContent: '옆 창에 띄우기' })
  tip.dataset.snailSide = ''
  tip.style.cssText = 'position:fixed;z-index:2147482999;display:none;height:28px;padding:0 10px;border:1px solid rgba(255,255,255,.25);border-radius:7px;background:rgba(20,22,25,.92);color:#fff;font:12px var(--vscode-chat-font-family,sans-serif);cursor:pointer;white-space:nowrap'
  let over
  const hide = () => { over = undefined; tip.style.display = 'none' }
  let mx = -1, my = -1
  const place = () => {
    const r = over.getBoundingClientRect()
    tip.style.left = Math.max(r.left + 4, Math.min(r.right, innerWidth) - tip.offsetWidth - 8) + 'px'
    // 그림 위쪽이 화면 밖이면 마우스 가까이에
    tip.style.top = (r.top > 50 ? r.top + 8 : Math.max(58, my - 44)) + 'px'
  }
  const look = (at, buttons) => {
    const img = window.__snailApi && !close && !buttons && at && under({ target: at, clientX: mx, clientY: my })
    if (!img) { if (over) hide(); return }
    if (img === over) return
    over = img
    if (!tip.isConnected) document.body.append(tip)
    tip.style.display = ''
    place()
  }
  window.addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; if (e.target !== tip) look(e.target, e.buttons) }, true)
  // Claude가 답을 쓰는 동안에는 글이 계속 밀린다. 마우스가 아직 그림 위면 단추를 따라 옮긴다.
  // 단추를 누르려는 참이면 그 자리에 둔다
  window.addEventListener('scroll', () => {
    if (mx < 0 || close) return
    const at = document.elementFromPoint(mx, my)
    if (at === tip && over?.isConnected) return
    look(at)
    if (over) place()
  }, true)
  document.documentElement.addEventListener('pointerleave', () => { mx = -1; hide() })
  // 누르기 전에 커서가 채팅 칸에서 빠지지 않게
  tip.addEventListener('mousedown', e => e.preventDefault())
  tip.addEventListener('click', e => {
    e.stopPropagation()
    if (over?.isConnected) beside(...together(over))
    hide()
  })

  window.addEventListener('click', e => {
    if (e.button || close || !e.isTrusted) return
    const img = under(e)
    if (!img) return
    e.preventDefault(); e.stopImmediatePropagation(); hide()
    open(...together(img))
  }, true)
} catch (e) { console.error('snail-viewer', e) } })()
