declare module 'virtual:markdown-svg-renderer' {
  export function renderSvgDiagram(
    diagram: import('./types').SvgDiagram,
    request: import('./question-surface').SurfaceRequest,
    signal: AbortSignal,
  ): Promise<{ canvas: OffscreenCanvas; width: number }>;
}
