export {}

declare global {
  interface TurnstileRenderOptions {
    sitekey: string
    action?: string
    theme?: 'light' | 'dark' | 'auto'
    language?: string
    size?: 'normal' | 'compact' | 'flexible'
    callback?: (token: string) => void
    'expired-callback'?: () => void
    'error-callback'?: () => void
    'timeout-callback'?: () => void
  }

  interface TurnstileApi {
    render(container: string | HTMLElement, options: TurnstileRenderOptions): string
    remove(widgetId: string): void
    reset(widgetId: string): void
  }

  interface Window {
    turnstile?: TurnstileApi
  }
}
