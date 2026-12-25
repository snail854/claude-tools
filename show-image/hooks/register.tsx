import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Opened } from '../types'

// show_image.py prints one line per picture:
// SHOW_IMAGE<TAB>small svg<TAB>large svg<TAB>name
// The small ones together stay under the 256 KB an editor draws per row, so the
// grid and the one large picture are never drawn at the same time.
const LINE = /^SHOW_IMAGE\t([^\t\n]+\.svg)\t(?:([^\t\n]+\.svg)\t)?([^\n]*)$/gm

const opened = atom({ plugin: 'show-image', key: 'opened' } as const, {} as Opened)

// The largest a picture is drawn, in CSS pixels; its shape is kept. The panel's
// own width caps every one of them.
type Size = { w: number; h: number }
const ALONE: Size = { w: 560, h: 480 }
const PAIR: Size = { w: 280, h: 360 }
const GRID: Size = { w: 185, h: 220 }

// The editor's cell at its 13px font. A picture fills its Box, so a font that
// differs changes the size a little and nothing else.
const CELL: Size = { w: 8.27, h: 18.19 }
// image-viewer finds the untouched original by this tag, and the pictures of one
// row by its id. Without that script the press enlarges the picture in place.
const tagged = (name: string, large: string, id: string) => {
  const hash = /([0-9a-f]+)\.svg$/.exec(large)?.[1]
  return hash === undefined ? name : `${name} [[snail-full:${hash}:${id}]]`
}

const ENLARGE = 'file:///크게-보기'
const SHRINK = 'file:///작게-보기'

// What is left for a picture in the panel once the header, the pinned prompt,
// the row's own lines and the composer (HEAD) and the arrows (SIDES) are drawn,
// so that an enlarged picture is seen whole, without scrolling.
const HEAD = 270
const SIDES = 130
const room = (viewport: { columns: number; rows: number } | undefined, isAlone: boolean): Size => {
  if (viewport === undefined) return { w: 520, h: 480 }
  const w = viewport.columns * CELL.w - (isAlone ? 40 : SIDES)
  const h = viewport.rows * CELL.h - HEAD - (isAlone ? 0 : 40)
  return { w: Math.min(1000, Math.max(200, w)), h: Math.min(1000, Math.max(240, h)) }
}

const fitted = (source: string, max: Size): Size => {
  const [, w, h] = /width="(\d+)" height="(\d+)"/.exec(source) ?? []
  if (!w || !h) return max
  const scale = Math.min(max.w / Number(w), max.h / Number(h))
  return { w: Number(w) * scale, h: Number(h) * scale }
}

export const register: Register = on => {
  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    const row = await next(e)
    if (e.surface === 'terminal' || e.props.tool !== 'Bash') return row
    const { command } = (e.props.input ?? {}) as { command?: string }
    if (!command?.includes('show_image.py')) return row
    // The editor hands the result as plain text, the engine as { stdout }.
    const { output } = e.props
    const stdout =
      typeof output === 'string'
        ? output
        : (output as { stdout?: string } | undefined)?.stdout
    if (typeof stdout !== 'string') return row

    const files = [...stdout.matchAll(LINE)].map(([, small, large, name]) => ({
      small: small!,
      large: large ?? small!,
      name: name!,
    }))
    if (files.length === 0) return row

    const { Box, Button, Markdown, Svg, Text } = $.ui.resolve(e)
    const id = e.props.tool_use_id
    const show = (index: number | undefined) =>
      update($, opened, all => {
        const { [id]: _, ...rest } = all
        return index === undefined ? rest : { ...rest, [id]: index }
      })

    // VS Code presses no Svg and draws a Button's label alone, so a blank link
    // is laid over the picture: a Box of no height after it, whose content
    // overflows upward. The outer Box cuts off what sticks out.
    const draw = async (
      path: string,
      name: string,
      full: string,
      max: Size,
      key: string,
      href: string,
      onPress: () => Promise<unknown>,
      isFramed = false,
    ) => {
      const source = await $.fs.read(path).catch(() => undefined)
      if (typeof source !== 'string') {
        return <Text dimColor>{name}: 그림 파일을 못 찾았어요</Text>
      }
      const size = fitted(source, max)
      if (e.surface !== 'vscode') {
        return <Svg source={source} alt={name} width={Math.round(size.w)} height={Math.round(size.h)} />
      }
      const lines = Math.ceil(size.h / CELL.h)
      const blank = '\u3000\u200b'.repeat((Math.ceil(size.w / 12) + 2) * (lines + 1))
      return (
        <Box flexDirection="row" flexWrap="nowrap" {...(isFramed && { width: '100%', justifyContent: 'center' as const })}>
          <Box flexDirection="column" alignItems="flex-start" width={Number((size.w / CELL.w).toFixed(1))} overflow="hidden">
            <Svg source={source} alt={tagged(name, full, id)} width={4000} />
            <Box flexDirection="column" justifyContent="flex-end" flexShrink={0} height={0} width="100%">
              <Box flexDirection="column" flexShrink={0} height={lines} width="100%" overflow="hidden">
                <Markdown key={key} text={`[${blank}](${href})`} pressableLinks={[href]} onLinkPress={() => onPress()} />
              </Box>
            </Box>
          </Box>
        </Box>
      )
    }

    const count = files.length
    const at = (await read($, opened))[id]
    const current = at === undefined ? undefined : files[at]

    if (count === 1) {
      const { large, name } = files[0]!
      return (
        <Box flexDirection="column" gap={1}>
          {row}
          {current === undefined
            ? await draw(large, name, large, ALONE, 'open-0', ENLARGE, () => show(0))
            : await draw(large, name, large, room(e.viewport, true), 'shrink', SHRINK, () => show(undefined))}
        </Box>
      )
    }

    if (at !== undefined && current !== undefined) {
      const large = room(e.viewport, false)
      return (
        <Box flexDirection="column" gap={1}>
          {row}
          <Box flexDirection="row" flexWrap="nowrap" alignItems="center" gap={1}>
            <Box flexShrink={0}>
              <Button key="prev" label="◀" onPress={() => show((at + count - 1) % count)} />
            </Box>
            {/* A fixed frame, so the arrows stay put from picture to picture. */}
            <Box flexDirection="column" width={Math.ceil(large.w / CELL.w)} height={Math.ceil(large.h / CELL.h)} flexShrink={1} alignItems="center" justifyContent="center">
              {await draw(current.large, current.name, current.large, large, 'shrink', SHRINK, () => show(undefined), true)}
            </Box>
            <Box flexShrink={0}>
              <Button key="next" label="▶" onPress={() => show((at + 1) % count)} />
            </Box>
          </Box>
          <Box flexDirection="row" gap={2} alignItems="center">
            <Text>{`${at + 1} / ${count}  ${current.name}`}</Text>
            <Button key="close" label="전체 보기" dimColor onPress={() => show(undefined)} />
          </Box>
        </Box>
      )
    }

    const cards = await Promise.all(
      files.map(async ({ small, large, name }, index) => (
        <Box flexDirection="column">
          {await draw(small, name, large, count === 2 ? PAIR : GRID, `open-${index}`, ENLARGE, () => show(index))}
          {e.surface === 'vscode' ? null : (
            <Button key={`button-${index}`} label={`${index + 1}번 크게`} dimColor onPress={() => show(index)} />
          )}
        </Box>
      )),
    )
    return (
      <Box flexDirection="column" gap={1}>
        {row}
        <Box flexDirection="row" flexWrap="wrap" gap={1}>
          {cards}
        </Box>
      </Box>
    )
  })
}
