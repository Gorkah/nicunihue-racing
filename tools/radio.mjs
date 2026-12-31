// Prepara la música de la radio en assets/radio (necesita ffmpeg en macOS, por aac_at):
//   node tools/radio.mjs [carpeta con los mp3 de incompetech.com, con el nombre de archivo de dial.js]
// Iguala el volumen a -14 LUFS, recorta los silencios y escribe autor y licencia. Lo que ya existe no se rehace.
import { spawnSync } from 'node:child_process'
import { existsSync, writeFileSync, unlinkSync, renameSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { EMISORAS, KM } from '../src/audio/dial.js'
import { techno } from '../src/audio/juerga.js'
import { perreo, nocturna } from './emisoras.js'
const OUT = 'assets/radio', PROPIAS = { aparcamiento: [perreo, 4], 'carretera-vacia': [nocturna, 4], polvora: [techno, 5] }
const ff = (...a) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-y', ...a], { encoding: 'utf8', maxBuffer: 1 << 26 }); if (r.status) throw new Error(r.stderr.slice(-600)); return r.stderr }
function wav(f, [L, R], n, sr = 44100) { // n vueltas y un final que se apaga
  const N = L.length * n, b = Buffer.alloc(44 + N * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + N * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * 4, 40)
  for (let i = 0; i < N; i++) { const g = Math.min(1, (N - i) / (sr * 6)) ** 1.5 * 32000, k = i % L.length; b.writeInt16LE(L[k] * g, 44 + i * 4); b.writeInt16LE(R[k] * g, 46 + i * 4) } writeFileSync(f, b)
}
for (const e of EMISORAS) for (const t of e.temas || []) {
  const o = join(OUT, t.f + '.m4a'), p = PROPIAS[t.f], w = join(tmpdir(), t.f + '.wav'), meta = ['-map_metadata', '-1', '-metadata', `title=${t.t}`, '-metadata', `artist=${t.a}`, '-metadata', `copyright=${t.a === KM ? 'Kevin MacLeod (incompetech.com). CC BY 4.0, https://creativecommons.org/licenses/by/4.0/' : 'Nicunihue Racing'}`]
  if (existsSync(o)) { const x = o.replace('.m4a', '.tmp.m4a'); ff('-i', o, '-c', 'copy', ...meta, '-movflags', '+faststart', x); renameSync(x, o); continue }
  const i = p ? w : join(process.argv[2] || '.', t.f + '.mp3'); if (p) wav(w, p[0](44100), p[1]); if (!existsSync(i)) { console.warn('Falta', i); continue }
  const corta = p ? '' : 'silenceremove=start_periods=1:start_threshold=-55dB,areverse,silenceremove=start_periods=1:start_threshold=-55dB,areverse,', r = ff('-i', i, '-af', corta + 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'), m = JSON.parse(r.slice(r.lastIndexOf('{'), r.lastIndexOf('}') + 1))
  ff('-i', i, '-map', '0:a', '-af', `${corta}loudnorm=I=-14:TP=-1.5:LRA=11:linear=true:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset},aresample=44100`, '-c:a', 'aac_at', '-b:a', '96k', '-ac', '2', ...meta, '-movflags', '+faststart', o); if (p) unlinkSync(w); console.log(t.f)
}
