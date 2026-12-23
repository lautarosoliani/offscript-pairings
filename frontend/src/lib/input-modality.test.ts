import { afterEach, describe, expect, it } from 'vitest'
import { trackInputModality } from './input-modality'

describe('trackInputModality', () => {
  let stop = () => {}
  afterEach(() => {
    stop()
    delete document.documentElement.dataset.input
  })

  it('records whether the last input was the keyboard or a pointer', () => {
    stop = trackInputModality()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }))
    expect(document.documentElement.dataset.input).toBe('keyboard')
    window.dispatchEvent(new Event('pointerdown'))
    expect(document.documentElement.dataset.input).toBe('pointer')
  })

  it('ignores keyboard shortcuts such as Cmd+C', () => {
    stop = trackInputModality()
    window.dispatchEvent(new Event('pointerdown'))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', metaKey: true }))
    expect(document.documentElement.dataset.input).toBe('pointer')
  })

  it('stops listening when cleaned up', () => {
    trackInputModality()()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }))
    expect(document.documentElement.dataset.input).toBeUndefined()
  })
})
