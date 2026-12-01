// Preserve the active certificate's theme without assuming a DOM during static rendering.
export function overlayContainer() {
  return typeof document === 'undefined'
    ? undefined
    : (document.getElementById('app') ?? undefined);
}
