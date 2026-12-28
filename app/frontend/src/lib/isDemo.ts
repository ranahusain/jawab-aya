// Pages under /demo show sample data and need no login. The demo is opened and
// left with a full page load, so this never changes while a page is open.
export const isDemo = /^\/demo(\/|$)/.test(window.location.pathname)
