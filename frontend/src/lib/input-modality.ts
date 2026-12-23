/**
 * Marks <html data-input="keyboard|pointer"> with the last kind of input used, so focus rings can be
 * shown only to keyboard users even where the browser's :focus-visible guesses wrong (Radix tabs
 * move focus with script after a click, which Chrome treats as focus-visible).
 */
export function trackInputModality(root: HTMLElement = document.documentElement): () => void {
  const onKey = (e: KeyboardEvent) => {
    if (!e.metaKey && !e.ctrlKey && !e.altKey) root.dataset.input = 'keyboard'
  }
  const onPointer = () => {
    root.dataset.input = 'pointer'
  }
  window.addEventListener('keydown', onKey, true)
  window.addEventListener('pointerdown', onPointer, true)
  return () => {
    window.removeEventListener('keydown', onKey, true)
    window.removeEventListener('pointerdown', onPointer, true)
  }
}
