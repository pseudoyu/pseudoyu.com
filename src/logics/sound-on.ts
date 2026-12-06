// Whether the site's sounds are on (remembered). The status line's switch needs only this; sound.ts, which makes them,
// re-exports it and stays out of the first script
// on unless the visitor turns it off; the browser still holds every sound until their first click or key (Yu 12-06).
// A new key, so the off that the old default wrote for every earlier visitor doesn't keep it silent
export const soundOn = useLocalStorage('machine.sound-on', true)
