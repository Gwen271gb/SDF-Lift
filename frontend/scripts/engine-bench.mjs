/**
 * Time and result fingerprint of the calculation code (stats, sync) on a long history.
 *
 *   node scripts/engine-bench.mjs [--root <frontend dir>] [--logs 500]
 *
 * The fingerprint hashes every result: two versions of the code must print the same one.
 */
import { createHash } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`)
  return i > 0 ? process.argv[i + 1] : fallback
}
const root = path.resolve(FRONTEND, arg('root', '.'))
const LOGS = Number(arg('logs', '500'))

const vite = await createServer({
  root, configFile: false, logLevel: 'error', appType: 'custom',
  server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true },
  resolve: { alias: { '@': path.join(root, 'src') } },
})
try {
  const load = (p) => vite.ssrLoadModule(`/src/${p}`)
  const stats = await load('lib/statsEngine.ts')
  const tools = await load('lib/workoutTools.ts')
  const sync = await load('lib/sync.ts')
  const catalog = await load('data/exerciseCatalog.ts')

  // Deterministic history: 6 exercises x 4 sets, 3 workouts a week, slow progress, some repeats.
  const ids = catalog.EXERCISE_CATALOG.slice(0, 24).map((e) => e.id)
  let rnd = 42
  const random = () => ((rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  const end = new Date(2026, 5, 30, 18, 0, 0).getTime()
  const logs = Array.from({ length: LOGS }, (_, i) => {
    const d = new Date(end - i * 2.3 * 86400000)
    const p = (n) => String(n).padStart(2, '0')
    return {
      id: `log-${i}`, title: `Workout ${i % 4}`, colorId: ['indigo', 'emerald', 'rose'][i % 3], durationMinutes: 60 + (i % 20), kcal: 300,
      startedAt: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:00`,
      entries: Array.from({ length: 6 }, (_, e) => ({
        exerciseId: ids[(i * 5 + (e === 5 && i % 7 === 0 ? 0 : e)) % ids.length],
        sets: Array.from({ length: 4 }, (_, s) => ({
          id: `s-${i}-${e}-${s}`, reps: 5 + Math.floor(random() * 8), weightKg: 40 + Math.round((LOGS - i) / 10) + Math.floor(random() * 8) * 2.5,
          setType: s === 0 ? 'warmup' : 'working', isWarmup: s === 0,
        })),
      })),
    }
  })
  const now = new Date(end)
  const rule = { enabled: true, mode: 'weight', weightStepKg: 2.5, repStep: 1, targetReps: 6 }
  const six = ids.slice(0, 6)
  const snap = {
    logs, templates: [], programFolders: [], customExercises: [], settings: { language: 'fr' }, bodyweightKg: 78,
    bodyweightLog: [], pinnedGraphs: [], manual1RMs: {}, exerciseNotes: {},
  }
  const first = sync.computePush(snap, sync.emptyMeta('a'), 1)
  const meta = { ...sync.emptyMeta('a'), hashes: first.hashUpdates }

  const cases = {
    workoutScreenRender: () => six.map((id) => [stats.computeQuickExerciseStats(logs, id), tools.computeOverloadSuggestion(logs, id, rule)]),
    yearlyReport: () => stats.computeYearlyReport(logs, 2025),
    monthlyReport: () => stats.computeMonthlyReport(logs, '2026-05'),
    allPrHits: () => stats.computeAllPrHits(logs),
    exerciseStats: () => six.map((id) => stats.computeExerciseStats(logs, id, now)),
    exerciseHistory: () => six.map((id) => stats.computeExerciseHistory(logs, id)),
    overview: () => stats.computeOverviewSeries(logs, '90d', 'lifted', 'cumulative', now),
    highlightsOne: () => logs.slice(0, 5).map((l) => stats.computeWorkoutHighlights(l, logs)),
    mostTrained: () => stats.computeMostTrainedExercises(logs),
    syncNothingToSend: () => sync.computePush(snap, meta, 2),
  }
  const out = { root: path.basename(root), logs: LOGS, ms: {} }
  const hash = createHash('sha256')
  for (const [name, fn] of Object.entries(cases)) {
    hash.update(JSON.stringify(fn()))
    const times = []
    const until = performance.now() + 1200
    while (times.length < 5 || (performance.now() < until && times.length < 60)) {
      const t = performance.now()
      fn()
      times.push(performance.now() - t)
    }
    times.sort((a, b) => a - b)
    out.ms[name] = Math.round(times[Math.floor(times.length / 2)] * 100) / 100
  }
  out.fingerprint = hash.digest('hex').slice(0, 16)
  console.log(JSON.stringify(out, null, 1))
} finally {
  await vite.close()
}
