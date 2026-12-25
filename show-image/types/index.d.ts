/** Which picture each row shows enlarged, by tool_use_id; absent, the grid. */
export type Opened = Record<string, number>

declare module 'claude-code' {
  interface PluginState {
    'show-image': { opened: Opened }
  }
}
