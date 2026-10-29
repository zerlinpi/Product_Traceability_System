/**
 * Responsive breakpoints and device shape.
 *
 * The framework already classifies the viewport: `appSettingsStore.mode` is
 * `mobile` for phones, portrait tablets and any window narrower than 1024px,
 * and it writes `data-mode="mobile"` onto `<body>`, which is what pts.css keys
 * its layout rules off. Pages only need this composable when they have to
 * change the **DOM** — a wide table becomes a card list — rather than just the
 * styling. Everything that can be expressed as CSS stays in pts.css.
 *
 * Do not re-derive the breakpoint here: one source of truth, one place to
 * change if the shop-floor tablets turn out to need a different cut-off.
 */
export function useIsMobile() {
  const appSettingsStore = useAppSettingsStore()
  return computed(() => appSettingsStore.mode === 'mobile')
}
