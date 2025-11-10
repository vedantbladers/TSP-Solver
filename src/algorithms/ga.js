// Simple Genetic Algorithm for TSP
// Exports: async function solveGA(points, options)
// options: populationSize, generations, mutationRate, onProgress, abortRef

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

function shuffle(array) {
  const a = array.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function makeIndividual(n) {
  return shuffle(Array.from({ length: n }, (_, i) => i))
}

function tournamentSelect(pop, fitnesses, k = 3) {
  let best = null
  for (let i = 0; i < k; i++) {
    const idx = Math.floor(Math.random() * pop.length)
    if (best === null || fitnesses[idx] > fitnesses[best]) best = idx
  }
  return pop[best].slice()
}

function orderedCrossover(a, b) {
  const n = a.length
  const child = new Array(n).fill(-1)
  const i = Math.floor(Math.random() * n)
  const j = Math.floor(Math.random() * n)
  const l = Math.min(i, j), r = Math.max(i, j)
  for (let k = l; k <= r; k++) child[k] = a[k]
  let cur = (r + 1) % n
  for (let k = 0; k < n; k++) {
    const gene = b[(r + 1 + k) % n]
    if (!child.includes(gene)) {
      child[cur] = gene
      cur = (cur + 1) % n
    }
  }
  return child
}

function mutateSwap(ind, mutationRate = 0.02) {
  const a = ind.slice()
  if (Math.random() < mutationRate) {
    const i = Math.floor(Math.random() * a.length)
    const j = Math.floor(Math.random() * a.length)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

async function sleep(ms = 0) {
  return new Promise((res) => setTimeout(res, ms))
}

export async function solveGA(points, options = {}) {
  const n = points.length
  if (n === 0) return { route: [], distance: 0 }

  const popSize = options.populationSize || 60
  const generations = options.generations || 150
  const mutationRate = options.mutationRate != null ? options.mutationRate : 0.03
  const onProgress = options.onProgress || (() => {})
  const abortRef = options.abortRef || { current: { aborted: false } }

  let population = Array.from({ length: popSize }, () => makeIndividual(n))
  let best = null
  let bestDist = Infinity

  for (let gen = 0; gen < generations; gen++) {
    if (abortRef.current && abortRef.current.aborted) throw new Error('aborted')

    const distances = population.map((ind) => routeDistance(points, ind))
    const fitnesses = distances.map((d) => 1 / (d + 1e-9))

    for (let i = 0; i < population.length; i++) {
      if (distances[i] < bestDist) {
        bestDist = distances[i]
        best = population[i].slice()
      }
    }

    if (gen % 1 === 0) onProgress({ generation: gen, bestDistance: bestDist, route: best && best.slice() })

    const newPop = []
    newPop.push(best.slice()) // elitism
    while (newPop.length < popSize) {
      const parentA = tournamentSelect(population, fitnesses, 3)
      const parentB = tournamentSelect(population, fitnesses, 3)
      let child = orderedCrossover(parentA, parentB)
      child = mutateSwap(child, mutationRate)
      newPop.push(child)
    }
    population = newPop

    if (gen % 5 === 0) await sleep(0)
  }

  return { route: best, distance: bestDist }
}
