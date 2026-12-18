(() => {
  'use strict'

  const TURNSTILE_SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
  const scriptSrc = document.currentScript && document.currentScript.src
  let embedOrigin = window.location.origin
  if (scriptSrc) {
    try {
      embedOrigin = new URL(scriptSrc).origin
    } catch {
      // Keep the page origin when the script URL cannot be parsed.
    }
  }

  let scriptPromise = null

  function makeError(code) {
    const error = new Error(code)
    error.code = code
    return error
  }

  function loadTurnstile() {
    if (window.turnstile) return Promise.resolve()
    if (scriptPromise) return scriptPromise

    scriptPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[src*="challenges.cloudflare.com/turnstile/v0/api.js"]')
      const script = existing || document.createElement('script')
      let settled = false
      let timeoutId

      const finish = (error) => {
        if (settled) return
        settled = true
        window.clearTimeout(timeoutId)
        if (!error && window.turnstile) {
          resolve()
          return
        }
        if (!existing) script.remove()
        scriptPromise = null
        reject(error || makeError('turnstile_unavailable'))
      }

      timeoutId = window.setTimeout(() => finish(makeError('turnstile_script_timeout')), 15_000)
      script.addEventListener('load', () => {
        finish(window.turnstile ? undefined : makeError('turnstile_unavailable'))
      }, { once: true })
      script.addEventListener('error', () => finish(makeError('turnstile_script_failed')), { once: true })

      if (!existing) {
        script.src = TURNSTILE_SCRIPT_URL
        script.async = true
        script.dataset.encryptedbinTurnstileEmbed = 'true'
        document.head.appendChild(script)
      }
    })

    return scriptPromise
  }

  class EncryptedBinTurnstile extends HTMLElement {
    static get observedAttributes() {
      return ['site-key', 'config-url', 'action', 'theme', 'language', 'size', 'name', 'unavailable-text']
    }

    constructor() {
      super()
      this._widget = null
      this._widgetId = null
      this._input = null
      this._status = null
      this._token = ''
      this._renderId = 0
      this._scheduled = false
    }

    get token() {
      return this._token
    }

    connectedCallback() {
      this._scheduleRender()
    }

    disconnectedCallback() {
      this._renderId += 1
      this._removeWidget()
    }

    attributeChangedCallback(name, oldValue, newValue) {
      if (oldValue !== newValue) {
        this._scheduleRender()
      }
    }

    _scheduleRender() {
      if (this._scheduled) return
      this._scheduled = true
      queueMicrotask(() => {
        this._scheduled = false
        if (this.isConnected) void this._render()
      })
    }

    reset() {
      this._clearToken()
      if (this._widgetId && window.turnstile) {
        window.turnstile.reset(this._widgetId)
      }
    }

    async _resolveSiteKey() {
      const explicit = this.getAttribute('site-key')?.trim()
      if (explicit) return explicit

      const configUrl = this.getAttribute('config-url')?.trim() || `${embedOrigin}/api/config`
      let response
      try {
        response = await fetch(configUrl)
      } catch {
        throw makeError('turnstile_unavailable')
      }
      if (!response.ok) throw makeError('turnstile_unavailable')
      const config = await response.json().catch(() => null)
      if (!config || !config.turnstileEnabled) throw makeError('turnstile_disabled')
      if (!config.turnstileConfigured || typeof config.turnstileSiteKey !== 'string' || !config.turnstileSiteKey) {
        throw makeError('turnstile_not_configured')
      }
      return config.turnstileSiteKey
    }

    async _render() {
      const renderId = ++this._renderId
      this._removeWidget()
      this._token = ''
      this.replaceChildren()
      this._status = null

      const widget = document.createElement('div')
      widget.className = 'encryptedbin-turnstile-widget'
      widget.style.minHeight = '65px'
      widget.style.width = '100%'

      const input = document.createElement('input')
      input.type = 'hidden'
      input.name = this.getAttribute('name')?.trim() || 'cf-turnstile-response'
      input.value = ''
      this._input = input
      this._widget = widget
      this.append(widget, input)

      try {
        const siteKey = await this._resolveSiteKey()
        if (renderId !== this._renderId || !this.isConnected) return
        await loadTurnstile()
        if (renderId !== this._renderId || !this.isConnected) return
        if (!window.turnstile) throw makeError('turnstile_unavailable')

        const action = this.getAttribute('action')?.trim() || 'create_paste'
        const theme = this.getAttribute('theme')?.trim() || 'auto'
        const language = this.getAttribute('language')?.trim() || 'auto'
        const size = this.getAttribute('size')?.trim() || 'flexible'

        this._widgetId = window.turnstile.render(widget, {
          sitekey: siteKey,
          action,
          theme,
          language,
          size,
          callback: (token) => {
            if (renderId !== this._renderId) return
            this._token = token
            if (this._input) this._input.value = token
            this.dispatchEvent(new CustomEvent('encryptedbin:verified', { detail: { token }, bubbles: true }))
          },
          'expired-callback': () => {
            if (renderId !== this._renderId) return
            this._clearToken()
            this.dispatchEvent(new CustomEvent('encryptedbin:expired', { bubbles: true }))
          },
          'error-callback': () => {
            if (renderId !== this._renderId) return
            this._clearToken()
            this.dispatchEvent(new CustomEvent('encryptedbin:error', {
              detail: { code: 'turnstile_failed' },
              bubbles: true,
            }))
          },
          'timeout-callback': () => {
            if (renderId !== this._renderId) return
            this._clearToken()
            this.dispatchEvent(new CustomEvent('encryptedbin:expired', { bubbles: true }))
          },
        })
      } catch (error) {
        if (renderId !== this._renderId || !this.isConnected) return
        this._showUnavailable(error && error.code ? error.code : 'turnstile_unavailable')
      }
    }

    _showUnavailable(code) {
      this._removeWidget()
      this._clearToken()
      const status = document.createElement('p')
      status.setAttribute('role', 'status')
      status.style.margin = '0'
      status.style.fontSize = '12px'
      status.textContent = this.getAttribute('unavailable-text')?.trim() || 'Cloudflare Turnstile is unavailable.'
      this._status = status
      if (this._input) this.insertBefore(status, this._input)
      else this.append(status)
      this.dispatchEvent(new CustomEvent('encryptedbin:error', { detail: { code }, bubbles: true }))
    }

    _clearToken() {
      this._token = ''
      if (this._input) this._input.value = ''
    }

    _removeWidget() {
      if (this._widgetId && window.turnstile) {
        window.turnstile.remove(this._widgetId)
      }
      this._widgetId = null
      if (this._widget) {
        this._widget.remove()
        this._widget = null
      }
      if (this._status) {
        this._status.remove()
        this._status = null
      }
    }
  }

  if (!customElements.get('encryptedbin-turnstile')) {
    customElements.define('encryptedbin-turnstile', EncryptedBinTurnstile)
  }
  window.EncryptedBinTurnstile = EncryptedBinTurnstile
})()
