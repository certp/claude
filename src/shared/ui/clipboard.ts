// Safari requires initiating the clipboard write within the original click.
export async function writeProtectedClipboard(read: () => Promise<string>, signal: AbortSignal) {
  const clipboard = navigator.clipboard;
  if (!clipboard) throw new Error('Clipboard unavailable');
  if (typeof ClipboardItem !== 'undefined' && typeof clipboard.write === 'function') {
    const blob = read().then((text) => {
      signal.throwIfAborted();
      return new Blob([text], { type: 'text/plain' });
    });
    // A browser can reject write() before consuming the promised representation.
    void blob.catch(() => {});
    await clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
  } else {
    const text = await read();
    signal.throwIfAborted();
    await clipboard.writeText(text);
  }
}
