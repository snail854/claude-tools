import { expect, test } from 'claude-code/testing'

const ENLARGE = { href: 'file:///크게-보기' }
const SHRINK = { href: 'file:///작게-보기' }
const svg = (tag: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="787" height="1400"><title>${tag}</title></svg>`
const lines = (n: number) =>
  Array.from({ length: n }, (_, i) => `SHOW_IMAGE\t/c/s${i}.svg\t/c/l${i}.svg\t${i}.png`).join('\n')
const row = (command: string, output: unknown) => ({
  plugin: 'show-image', component: 'ToolUse', requestId: 't1', surface: 'vscode',
  props: {
    tool_use_id: 't1', tool: 'Bash', input: { command },
    isRunning: false, isErrored: false, isInterrupted: false, output,
  },
}) as const
const RUN = 'python3 .claude/tools/show_image.py a.png'

test('one picture is drawn large, from text or a record', async ($, on) => {
  on('fs.read', (_, e) => ({ value: svg(e.path) }))
  for (const output of [lines(1), { stdout: lines(1), stderr: '', interrupted: false }]) {
    const ui = await $.ui.mount(row(RUN, output))
    expect((await ui.findAll({ type: 'Svg' })).length).toBe(1)
    await ui.press({ key: 'open-0', link: ENLARGE })
    expect((await ui.findAll({ type: 'Svg' })).length).toBe(1)
    await ui.press({ key: 'shrink', link: SHRINK })
    expect(await ui.find({ key: 'open-0' })).toBeDefined()
    await ui.unmount()
  }
})

test('other commands are left alone', async ($, on) => {
  on('fs.read', (_, e) => ({ value: svg(e.path) }))
  const ui = await $.ui.mount(row('ls', lines(1)))
  expect(await ui.find({ type: 'Svg' })).toBeUndefined()
  await ui.unmount()
})

test('five pictures: grid, enlarge, arrows wrap round, back', async ($, on) => {
  on('fs.read', (_, e) => ({ value: svg(e.path) }))
  const ui = await $.ui.mount(row(RUN, lines(5)))
  const shown = async () => (await ui.findAll({ type: 'Svg' })).map(s => String(s.props.alt).replace(/ \[\[.*/, ''))
  expect(await shown()).toEqual(['0.png', '1.png', '2.png', '3.png', '4.png'])
  await ui.press({ key: 'open-3', link: ENLARGE })
  expect(await shown()).toEqual(['3.png'])
  await ui.press({ key: 'next' })
  await ui.press({ key: 'next' })
  expect(await shown()).toEqual(['0.png'])
  await ui.press({ key: 'prev' })
  expect(await shown()).toEqual(['4.png'])
  await ui.press({ key: 'shrink', link: SHRINK })
  expect((await shown()).length).toBe(5)
  await ui.press({ key: 'open-1', link: ENLARGE })
  await ui.press({ key: 'close' })
  expect((await shown()).length).toBe(5)
  await ui.unmount()
})

test('the blank link stays under the 16384 characters the editor reads', async ($, on) => {
  on('fs.read', (_, e) => ({ value: svg(e.path) }))
  const ui = await $.ui.mount(row(RUN, lines(2)))
  const link = await ui.find({ key: 'open-0' })
  expect(link?.props.text.length).toBeLessThan(16384)
  await ui.unmount()
  const one = await $.ui.mount(row(RUN, lines(1)))
  await one.press({ key: 'open-0', link: ENLARGE })
  expect((await one.find({ key: 'shrink' }))?.props.text.length).toBeLessThan(16384)
  await one.unmount()
})

test('an enlarged picture is no taller than the panel leaves', async ($, on) => {
  on('fs.read', (_, e) => ({ value: svg(e.path) }))
  const ui = await $.ui.mount({ ...row(RUN, lines(1)), viewport: { columns: 80, rows: 55 } })
  await ui.press({ key: 'open-0', link: ENLARGE })
  const text = (await ui.find({ key: 'shrink' }))?.props.text as string
  // 55 rows are 1000px, less 270: 730 tall, 41 lines of blank, 411 wide.
  expect(text.split('\u3000').length - 1).toBe((Math.ceil(411 / 12) + 2) * 42)
  await ui.unmount()
})

test('each picture names its original and its row', async ($, on) => {
  on('fs.read', (_, e) => ({ value: svg(e.path) }))
  const out = 'SHOW_IMAGE\t/c/0a.svg\t/c/1b.svg\ta.png\nSHOW_IMAGE\t/c/2c.svg\t/c/3d.svg\tb.png'
  const ui = await $.ui.mount(row(RUN, out))
  expect((await ui.findAll({ type: 'Svg' })).map(s => s.props.alt)).toEqual([
    'a.png [[snail-full:1b:t1]]', 'b.png [[snail-full:3d:t1]]',
  ])
  await ui.unmount()
})
