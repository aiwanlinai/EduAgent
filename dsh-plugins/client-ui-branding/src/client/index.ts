import React, { useSyncExternalStore } from 'react'
import { normalizeVisualStyle, tokensForVisualStyle } from '../theme.js'
import { genericMarkSVG, productIdentity } from '../identity.js'
import { installProductIdentity } from './product-identity.js'
import { bindDesktopAction, bindSettingsOpenAction } from './desktop-actions.js'
import { registerSettingsIcons } from './settings-icons.js'

export const inject = ['slots', 'theme', 'sessions']

const h = React.createElement
const SETTINGS_NAMESPACE = 'chatecnu-brand'
const TOKEN_SOURCE = '@chatecnu-work/dsh-client-ui-branding'
const choices = Object.freeze([
  { id: 'dsh', description: '清爽的蓝灰视觉。', colors: ['#f6f8fb', '#4d6bfe'] },
  { id: 'ecnu-liwa', description: '白底、枣红与暖灰视觉。', colors: ['#fffaf7', '#9f2636'] },
])

function ProductMark({ size = 22, className, service }) {
  const snapshot = useBrandSnapshot(service)
  const { logoUrl } = productIdentity(snapshot)
  const color = normalizeVisualStyle(snapshot.value?.visualStyle) === 'ecnu-liwa' ? '#9f2636' : '#2575ff'
  return h('img', {
    width: size, height: size, className, alt: '', 'aria-hidden': true,
    src: logoUrl || `data:image/svg+xml,${encodeURIComponent(genericMarkSVG(color))}`,
    style: { objectFit: 'contain', flexShrink: 0 },
  })
}

function useBrandSnapshot(service) {
  return useSyncExternalStore(
    listener => service.subscribe(listener),
    () => service.getSnapshot(),
    () => service.getSnapshot(),
  )
}

function VisualStyleRow({ service }) {
  const snapshot = useSyncExternalStore(
    listener => service.subscribe(listener),
    () => service.getSnapshot(),
    () => service.getSnapshot(),
  )
  const selected = normalizeVisualStyle(snapshot.value?.visualStyle)
  const { styleLabels } = productIdentity(snapshot)
  return h('section', { style: { padding: '16px 0', borderBottom: '1px solid var(--dsw-alias-border-l2)' } },
    h('div', { style: { marginBottom: 8, color: 'var(--dsw-alias-label-primary)', fontSize: 14 } }, '配色'),
    h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(180px, 1fr))', gap: 8 } },
      ...choices.map(choice => h('button', {
        key: choice.id,
        type: 'button',
        'aria-pressed': selected === choice.id,
        disabled: snapshot.writable !== true,
        onClick: () => { void service.set('visualStyle', choice.id) },
        style: {
          display: 'grid', gridTemplateColumns: '42px 1fr', alignItems: 'center', gap: 12,
          minHeight: 78, padding: '13px 15px', borderRadius: 14, textAlign: 'left', cursor: 'pointer',
          border: `1px solid ${selected === choice.id ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-border-l2)'}`,
          background: selected === choice.id ? 'var(--dsw-alias-bg-module-platform)' : 'transparent',
          color: 'var(--dsw-alias-label-primary)',
        },
      },
      h('span', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', overflow: 'hidden', width: 40, height: 40, border: '1px solid var(--dsw-alias-border-l2)', borderRadius: 10 } },
        ...choice.colors.map(color => h('span', { key: color, style: { background: color } })),
      ),
      h('span', null,
        h('strong', { style: { display: 'block', fontSize: 14, lineHeight: 1.5 } }, styleLabels[choice.id]),
        h('span', { style: { display: 'block', marginTop: 2, color: 'var(--dsw-alias-label-secondary)', fontSize: 12, lineHeight: 1.45 } }, choice.description),
      ))),
    ),
  )
}

function ProductBrandName({ service }) {
  const identity = productIdentity(useBrandSnapshot(service))
  return h('span', {
    style: {
      color: 'var(--dsw-alias-label-primary)', fontSize: 15, fontWeight: 650,
      letterSpacing: '-0.01em', whiteSpace: 'nowrap',
    },
  }, identity.name)
}


export function apply(ctx) {
  registerSettingsIcons(ctx)
  ctx.inject(['uiWorkspace'], context => context.effect(() =>
    bindDesktopAction('new-session', () => context.uiWorkspace.startSession()), 'eduwork: tray new session'))
  // The settings entry declares this child slot together with its shell store,
  // so an early queued action is drained only after the idempotent owner action exists.
  // The pinned npm runtime predates that shell store; its own settings UI remains
  // usable, so only the optional tray action is skipped there.
  ctx.slots.inject('settings.trigger', () => {
    if (!ctx.slots.entries('sidebar.settings').some(entry => entry.store !== undefined)) return () => {}
    return bindSettingsOpenAction({
      slots: ctx.slots,
      sessions: ctx.sessions.list,
      isOnboardingVisible: () => Boolean(document.querySelector('#root[inert]'))
        || [...document.querySelectorAll('[role="dialog"]')]
          .some(element => element.getAttribute('data-shortcut-modal') !== 'settings'),
      onFallback: () => { console.warn('[eduwork] session list not ready after 5 seconds; waiting for onboarding/modal to settle before opening settings') },
    })
  })
  let activated = false
  const activate = (scopeCtx, scope) => {
    if (activated) return
    activated = true
    let clearTokens = () => {}
    const adopt = () => {
      clearTokens()
      clearTokens = () => {}
      const visualStyle = normalizeVisualStyle(scope.getSnapshot().value?.visualStyle)
      if (scope.getSnapshot().status !== 'loading') document.documentElement.dataset.chatecnuVisualStyle = visualStyle
      const logoAccent = visualStyle === 'ecnu-liwa' ? '#9f2636' : '#2575ff'
      document.documentElement.style.setProperty('--chatecnu-logo-accent', logoAccent)
      const tokens = tokensForVisualStyle(visualStyle)
      if (tokens !== null) clearTokens = scopeCtx.theme.overrideTokens(TOKEN_SOURCE, tokens)
    }
    adopt()
    scopeCtx.effect(() => scope.subscribe(adopt), 'chatecnu-work: visual-style adoption')
    scopeCtx.effect(() => () => {
      clearTokens()
      delete document.documentElement.dataset.chatecnuVisualStyle
      document.documentElement.style.removeProperty('--chatecnu-logo-accent')
    }, 'chatecnu-work: visual-style tokens')
    scopeCtx.effect(() => installProductIdentity(scope), 'eduwork: document identity')

    scopeCtx.slots.inject('settings.about.brand', () => scopeCtx.slots.register({
      name: 'settings.about.brand', inject: () => ({ service: scope }),
    }, ProductMark))

    scopeCtx.slots.inject('sidebar.brand.mark', () =>
      scopeCtx.slots.inject('sidebar.brand.name', () =>
        scopeCtx.slots.inject('conversation.hero.brand.mark', function* () {
          yield scopeCtx.slots.register({ name: 'sidebar.brand.mark', inject: () => ({ service: scope }) }, ProductMark)
          yield scopeCtx.slots.register({ name: 'sidebar.brand.name', inject: () => ({ service: scope }) }, ProductBrandName)
          yield scopeCtx.slots.register({ name: 'conversation.hero.brand.mark', inject: () => ({ service: scope }) }, ProductMark)
        })))

    scopeCtx.slots.inject('settings.general.item', () => scopeCtx.slots.register({
      name: 'settings.general.item', id: 'chatecnu-visual-style', order: 15,
      inject: () => ({ service: scope }),
    }, VisualStyleRow))
  }
  // Newer DSH releases expose configForms; the pinned npm runtime still exposes
  // the equivalent settingsScope. Whichever service activates first owns the
  // brand settings, so both build lanes share this client source.
  ctx.inject(['configForms'], scopeCtx => {
    activate(scopeCtx, scopeCtx.configForms.get(SETTINGS_NAMESPACE))
  })
  ctx.inject(['settingsScope'], scopeCtx => {
    if (scopeCtx.get('configForms')) return
    activate(scopeCtx, scopeCtx.settingsScope.bind({ namespace: SETTINGS_NAMESPACE }))
  })
}

export { ProductBrandName, ProductMark }
