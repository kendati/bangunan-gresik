import { deviceView } from '../services/kuula.js';
/** Kamera mengikuti gerak HP. Geseran jari hanya memutar arah dasarnya (`nudge`), jadi sentuhan tidak mematikan mode ini. */
export function tilt({ yaw, set, onChange }) {
  let on = null, base = 0;
  const self = {
    get on() { return !!on; },
    nudge(d) { base += d; },
    stop() { if (!on) return; removeEventListener('deviceorientation', on); on = null; onChange(false); },
    /** Hasilnya null bila sensor tidak ada atau izinnya ditolak. */
    async toggle() {
      if (on) { self.stop(); return false; }
      const D = window.DeviceOrientationEvent;
      if (!D || (D.requestPermission && await D.requestPermission().catch(() => '') !== 'granted')) return null;
      const first = await new Promise(r => { const f = e => { if (e.alpha !== null) done(e); }, done = e => { removeEventListener('deviceorientation', f); clearTimeout(t); r(e); }, t = setTimeout(done, 1500, null); addEventListener('deviceorientation', f); });
      if (!first || on) return first && true;
      base = yaw() - deviceView(first).yaw;
      on = e => { if (e.alpha === null) return; const w = deviceView(e); set(((w.yaw + base + 540) % 360 + 360) % 360 - 180, w.pitch); };
      addEventListener('deviceorientation', on); onChange(true); return true;
    }
  };
  return self;
}
