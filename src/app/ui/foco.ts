import { useEffect, useState } from 'react'
import { estadoDe } from '../../compartido/concentracion'
import type { Sesion } from '../../compartido/valores'

// ------------------------------------------------------------------ pantalla completa
/** Hay que llamarla en el mismo toque. Si el dispositivo no puede, la vista ya ocupa toda la pantalla. */
export function pantallaCompleta() {
  try { void document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {}) } catch { /* no se puede */ }
}
export function salirDeCompleta() { if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}) }
export function useCompleta() {
  const [si, poner] = useState(() => !!document.fullscreenElement)
  useEffect(() => {
    const f = () => poner(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', f)
    return () => document.removeEventListener('fullscreenchange', f)
  }, [])
  return si
}

// ------------------------------------------------------------------ sin que se apague
export function usePantallaEncendida(si: boolean) {
  useEffect(() => {
    if (!si || !('wakeLock' in navigator)) return
    let bloqueo: WakeLockSentinel | undefined, fuera = false
    const pedir = () => {
      if (document.visibilityState !== 'visible') return
      navigator.wakeLock.request('screen').then((b) => { if (fuera) void b.release(); else bloqueo = b }, () => {})
    }
    pedir()
    document.addEventListener('visibilitychange', pedir)
    return () => { fuera = true; document.removeEventListener('visibilitychange', pedir); void bloqueo?.release() }
  }, [si])
}

// ------------------------------------------------------------------ aviso al acabar
let audio: AudioContext | undefined
/** Los navegadores solo dejan sonar si se preparó con un toque. */
export function prepararSonido() {
  try { audio ??= new AudioContext(); void audio.resume() } catch { /* sin sonido */ }
}
/** Dos notas suaves. */
function sonar() {
  if (!audio) return
  for (const [i, tono] of [523.25, 659.25].entries()) {
    const o = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime + i * .28
    o.frequency.value = tono
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(.16, t + .04); v.gain.exponentialRampToValueAtTime(.001, t + .9)
    o.connect(v).connect(audio.destination)
    o.start(t); o.stop(t + 1)
  }
}
export function useAviso(cuando: number | null, sonido: boolean, vibracion: boolean) {
  useEffect(() => {
    if (cuando === null) return
    const falta = cuando - Date.now()
    if (falta <= 0) return
    const t = setTimeout(() => {
      if (sonido) sonar()
      if (vibracion) navigator.vibrate?.([180, 120, 180])
    }, falta)
    return () => clearTimeout(t)
  }, [cuando, sonido, vibracion])
}

/** La hora, al compás del contador: cambia justo cuando cambia el segundo que se ve. */
export function useSegundo(s: Sesion | undefined) {
  const [ahora, poner] = useState(() => Date.now())
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>
    const tic = () => {
      const ya = Date.now()
      poner(ya)
      const e = s && estadoDe(s, ya)
      t = setTimeout(tic, e && e.avisa !== null ? 1000 - (e.llevado % 1000) + 5 : 30_000)
    }
    t = setTimeout(tic, 0)
    const ver = () => { if (document.visibilityState === 'visible') { clearTimeout(t); tic() } }
    document.addEventListener('visibilitychange', ver)
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', ver) }
  }, [s])
  return ahora
}
