// Whether the site's sounds are on (remembered). The status line's switch needs only this; sound.ts, which makes them,
// re-exports it and stays out of the first script
export const soundOn = useLocalStorage('machine.sound', false)
