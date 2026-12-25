// Claude 창이 확장과 신호를 주고받는 통로는 한 번만 얻을 수 있어서, 창 프로그램보다 먼저 자리를 잡고 하나 받아 둔다.
;(() => { try {
  const get = window.acquireVsCodeApi
  if (typeof get === 'function') window.acquireVsCodeApi = (...a) => (window.__snailApi = get(...a))
} catch (e) { console.error('snail-viewer pre', e) } })();
