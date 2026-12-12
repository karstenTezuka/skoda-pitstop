/**
 * Feature switches. Turned-off features keep their code so they can come back
 * by flipping a flag (and, for widgets, re-adding the build plugin; see below).
 */
export const FEATURES = {
  /** Drive Live Activity on the Lock Screen and in the Dynamic Island. */
  liveActivity: false,
  /**
   * Home and Lock Screen widgets. Off: the app stops publishing widget data.
   * The widget extension itself is left out of the build by removing
   * "@bacons/apple-targets" from app.config.ts plugins; add it back, plus the
   * ios.entitlements app group "group.<your bundle id>", and rebuild to
   * bring widgets back. Code lives in targets/widgets and src/widgets.
   */
  widgets: false,
  /**
   * Demo mode (generated sample car, trips and logbook) for development and screenshots.
   * Release builds leave it out: the toggle is hidden and any saved demo setting is ignored.
   */
  demo: __DEV__,
} as const;
