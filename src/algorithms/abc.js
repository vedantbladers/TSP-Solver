// Simple ABC-style refinement for TSP (uses 2-opt style local search)
// Exports: async function refineWithABC(points, initialRoute, options)
// options: abcCycles, onProgress, abortRef

function dist(a, b) {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return Math.hypot(dx, dy)
}

function routeDistance(points, route) {
  let d = 0
  for (let i = 0; i < route.length; i++) {
    const a = points[route[i]]
    const b = points[route[(i + 1) % route.length]]
    d += dist(a, b)
  }
  return d
}

function twoOptSwap(route, i, k) {
  const newRoute = route.slice(0, i)
  const rev = route.slice(i, k + 1).reverse()
  const rest = route.slice(k + 1)
  return newRoute.concat(rev, rest)
}

async function sleep(ms = 0) {
  return new Promise((res) => setTimeout(res, ms))
}

export async function refineWithABC(points, initialRoute = null, options = {}) {
  const n = points.length
  if (n === 0) return { route: [], distance: 0 }

  const abcCycles = options.abcCycles || 80
  const onProgress = options.onProgress || (() => {})
  const abortRef = options.abortRef || { current: { aborted: false } }

  // if no initial route provided, start with a simple sequential route
  let best = initialRoute && initialRoute.length === n ? initialRoute.slice() : Array.from({ length: n }, (_, i) => i)
  let bestDist = routeDistance(points, best)

  for (let cycle = 0; cycle < abcCycles; cycle++) {
    if (abortRef.current && abortRef.current.aborted) throw new Error('aborted')

    let improved = false
    // try some random 2-opt moves
    for (let t = 0; t < Math.max(10, Math.floor(n / 2)); t++) {
      const i = Math.floor(Math.random() * (n - 1))
      const k = i + 1 + Math.floor(Math.random() * (n - i - 1))
      const candidate = twoOptSwap(best, i, k)
      const d = routeDistance(points, candidate)
      if (d < bestDist) {
        bestDist = d
        best = candidate
        improved = true
        break
      }
    }

    if (!improved) {
      // small perturbation
      const i = Math.floor(Math.random() * (n - 1))
      const k = i + 1 + Math.floor(Math.random() * (n - i - 1))
      best = twoOptSwap(best, i, k)
      bestDist = routeDistance(points, best)
    }

    if (cycle % 1 === 0) onProgress({ generation: cycle, bestDistance: bestDist, route: best && best.slice() })
    if (cycle % 3 === 0) await sleep(0)
  }

  return { route: best, distance: bestDist }
}
