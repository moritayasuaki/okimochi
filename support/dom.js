// Injected only into a fresh test profile. Keep DOM interactions separate
// from the assertions in the Risp suites.
(() => {
  const attach = Element.prototype.attachShadow
  Element.prototype.attachShadow = function (options) {
    return attach.call(this, {...options, mode: 'open'})
  }

  window.$$ = selector => {
    const widget = document.querySelector('aside[data-okimochi-private]')?.shadowRoot
    return [...document.querySelectorAll(selector), ...widget?.querySelectorAll(selector) || []]
  }
  window.$ = selector => $$(selector)[0] || null
  window.visible = selector => !!$(selector)?.getClientRects().length
  window.report = () => JSON.parse(localStorage.getItem('okimochi.sessions.v1'))?.[0]
  window.upload = (selector, name, type, content) => {
    const transfer = new DataTransfer()
    transfer.items.add(new File([content], name, {type}))
    const input = $(selector)
    input.files = transfer.files
    input.dispatchEvent(new Event('change', {bubbles:true}))
  }
  const click = HTMLAnchorElement.prototype.click
  HTMLAnchorElement.prototype.click = function () {
    if (this.download && this.href.startsWith('blob:')) {
      if(/\.(txt|feature)$/.test(this.download))return fetch(this.href).then(res=>res.text()).then(data=>{window.downloadedText=data})
      return fetch(this.href).then(res=>res.json()).then(data=>{window.downloaded=data})
    }
    return click.call(this)
  }
})()
