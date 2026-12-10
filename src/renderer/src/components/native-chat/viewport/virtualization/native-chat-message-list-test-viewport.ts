const TEST_VIEWPORT_HEIGHT_PX = 1_000_000
const TEST_ROW_HEIGHT_PX = 48
// The virtualizer sizes the viewport from clientHeight and rows from offsetHeight.
const STUBBED_HEIGHTS = ['offsetHeight', 'clientHeight'] as const

/** Give non-windowing component tests a measurable viewport that contains every fixture row. */
export function installNativeChatMessageListTestViewport(): () => void {
  const restores = STUBBED_HEIGHTS.map((property) => {
    const own = Object.getOwnPropertyDescriptor(HTMLElement.prototype, property)
    const inherited = own ?? Object.getOwnPropertyDescriptor(Element.prototype, property)
    Object.defineProperty(HTMLElement.prototype, property, {
      configurable: true,
      get(this: HTMLElement): number {
        if (this.hasAttribute('data-native-chat-scroll')) {
          return TEST_VIEWPORT_HEIGHT_PX
        }
        if (this.dataset.index !== undefined) {
          return TEST_ROW_HEIGHT_PX
        }
        return inherited?.get?.call(this) ?? 0
      }
    })
    return () => {
      if (own) {
        Object.defineProperty(HTMLElement.prototype, property, own)
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, property)
      }
    }
  })
  return () => restores.forEach((restore) => restore())
}
