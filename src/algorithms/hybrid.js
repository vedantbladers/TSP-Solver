// Hybrid TSP solver: Genetic Algorithm (GA) + simple Artificial Bee Colony (ABC) style refinement.
// Exports: async function solveTSP(points, options)
// options: populationSize, generations, abcCycles, onProgress({generation,bestDistance,route}), abortRef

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

// Ordered Crossover (OX)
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

// simple swap mutation
function mutateSwap(ind, mutationRate = 0.02) {
  const a = ind.slice()
  if (Math.random() < mutationRate) {
    const i = Math.floor(Math.random() * a.length)
    const j = Math.floor(Math.random() * a.length)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// 2-opt improvement
function twoOptSwap(route, i, k) {
  const newRoute = route.slice(0, i)
  const rev = route.slice(i, k + 1).reverse()
  const rest = route.slice(k + 1)
  return newRoute.concat(rev, rest)
}

async function sleep(ms = 0) {
  return new Promise((res) => setTimeout(res, ms))
}

export async function solveTSP(points, options = {}) {
  const n = points.length
  if (n === 0) return { route: [], distance: 0 }

  const popSize = options.populationSize || 60
  const generations = options.generations || 150
  const abcCycles = options.abcCycles || 80
  const onProgress = options.onProgress || (() => {})
  const abortRef = options.abortRef || { current: { aborted: false } }

  // initialize population
  let population = Array.from({ length: popSize }, () => makeIndividual(n))

  let best = null
  let bestDist = Infinity

  for (let gen = 0; gen < generations; gen++) {
    if (abortRef.current && abortRef.current.aborted) throw new Error('aborted')

    const distances = population.map((ind) => routeDistance(points, ind))
    const fitnesses = distances.map((d) => 1 / (d + 1e-9))

    // update best
    for (let i = 0; i < population.length; i++) {
      if (distances[i] < bestDist) {
        bestDist = distances[i]
        best = population[i].slice()
      }
    }

    // progress callback
    if (gen % 1 === 0) {
      onProgress({ generation: gen, bestDistance: bestDist, route: best && best.slice() })
    }

    // create new population
    const newPop = []
    // elitism: carry over the best individual
    newPop.push(best.slice())

    while (newPop.length < popSize) {
      const parentA = tournamentSelect(population, fitnesses, 3)
      const parentB = tournamentSelect(population, fitnesses, 3)
      let child = orderedCrossover(parentA, parentB)
      child = mutateSwap(child, 0.03)
      newPop.push(child)
    }

    population = newPop

    // yield to UI occasionally
    if (gen % 5 === 0) await sleep(0)
  }

  // ABC-style refinement: for several cycles, try local improvements on best and on population
  for (let cycle = 0; cycle < abcCycles; cycle++) {
    if (abortRef.current && abortRef.current.aborted) throw new Error('aborted')

    // try improving best by random 2-opt
    let improved = false
    for (let t = 0; t < 50; t++) {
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

    // also scout improvements on a few population members
    for (let pi = 0; pi < Math.min(10, population.length); pi++) {
      const idx = Math.floor(Math.random() * population.length)
      const ind = population[idx]
      // small 2-opt
      const i = Math.floor(Math.random() * (n - 1))
      const k = i + 1 + Math.floor(Math.random() * (n - i - 1))
      const candidate = twoOptSwap(ind, i, k)
      const d = routeDistance(points, candidate)
      const oldd = routeDistance(points, ind)
      if (d < oldd) population[idx] = candidate
      if (d < bestDist) {
        bestDist = d
        best = candidate
        improved = true
      }
    }

    if (cycle % 1 === 0) {
      onProgress({ generation: generations + cycle, bestDistance: bestDist, route: best && best.slice() })
    }

    if (!improved) {
      // small random perturbation to escape local minima — only accept if it improves
      const i = Math.floor(Math.random() * (n - 1))
      const k = i + 1 + Math.floor(Math.random() * (n - i - 1))
      const candidate = twoOptSwap(best, i, k)
      const cd = routeDistance(points, candidate)
      if (cd < bestDist) {
        best = candidate
        bestDist = cd
      }
    }

    if (cycle % 3 === 0) await sleep(0)
  }

  return { route: best, distance: bestDist }
}
