import React, { useState, useRef } from 'react'
import './index.css'
import Map from './components/Map'
import { solveTSP } from './algorithms/hybrid'
import { solveGA } from './algorithms/ga'
import { refineWithABC } from './algorithms/abc'

export default function App() {
  const [points, setPoints] = useState([])
  const [running, setRunning] = useState(false)
  const [bestRoute, setBestRoute] = useState(null)
  const [bestDistance, setBestDistance] = useState(null)
  const [progress, setProgress] = useState({ generation: 0, bestDistance: Infinity })
  const abortRef = useRef({ aborted: false })

  function addRandomPoints(n = 25) {
    const rectW = 900, rectH = 600
    const pts = Array.from({ length: n }, () => ({
      x: Math.round(Math.random() * (rectW - 20)) + 10,
      y: Math.round(Math.random() * (rectH - 20)) + 10,
    }))
    setPoints(pts)
    setBestRoute(null)
    setBestDistance(null)
  }

  const [algo, setAlgo] = useState('hybrid')
  const [params, setParams] = useState({ populationSize: 80, generations: 200, mutationRate: 0.03, abcCycles: 120 })

  async function runSolver(forcedAlgo = null) {
    if (points.length < 2) return
    setRunning(true)
    abortRef.current.aborted = false
    setProgress({ generation: 0, bestDistance: Infinity })
    setBestRoute(null)
    setBestDistance(null)
    const which = forcedAlgo || algo
    const onProgress = ({ generation, bestDistance: d, route }) => {
      setProgress({ generation, bestDistance: d })
      setBestRoute(route)
      setBestDistance(d)
    }

    try {
      const t0 = performance.now()
      let res
      if (which === 'ga') {
        res = await solveGA(points, { populationSize: params.populationSize, generations: params.generations, mutationRate: params.mutationRate, onProgress, abortRef })
      } else if (which === 'abc') {
        // use current bestRoute as initial (if any) otherwise simple sequential
        res = await refineWithABC(points, bestRoute, { abcCycles: params.abcCycles, onProgress, abortRef })
      } else {
        res = await solveTSP(points, { populationSize: params.populationSize, generations: params.generations, abcCycles: params.abcCycles, onProgress, abortRef })
      }
      const t1 = performance.now()
      // record this algorithm's result and update the global best across runs
      setResults((r) => {
        const nr = { ...r, [which]: { route: res.route, distance: res.distance, time: t1 - t0 } }
        // compute best distance among available results and remember which algorithm produced it
        const entries = Object.entries(nr)
        let bKey = null
        let bDist = Infinity
        for (const [k, v] of entries) {
          if (v && v.distance != null && v.distance < bDist) {
            bDist = v.distance
            bKey = k
          }
        }
        if (bDist < Infinity) {
          setBestDistance(bDist)
          if (bKey) {
            setBestAlgo(bKey)
            setBestRoute(nr[bKey].route)
          }
        }
        return nr
      })
    } catch (e) {
      console.log('Solver aborted or failed', e)
    } finally {
      setRunning(false)
    }
  }

  function stopSolver() {
    // abort any running solver and clear all state so the map and data are reset
    if (abortRef && abortRef.current) abortRef.current.aborted = true
    setRunning(false)
    setPoints([])
    setResults({})
    setBestRoute(null)
    setBestDistance(null)
    setProgress({ generation: 0, bestDistance: Infinity })
  }

  const [results, setResults] = useState({})
  const [bestAlgo, setBestAlgo] = useState(null)

  // deterministic small 5-point dataset (short distances) for manual testing
  function useTestFive() {
    const pts = [
      { x: 100, y: 100 }, // 0
      { x: 140, y: 100 }, // 1
      { x: 140, y: 140 }, // 2
      { x: 100, y: 140 }, // 3
      { x: 120, y: 120 }, // 4 center-ish
    ]
    setPoints(pts)
    setBestRoute(null)
    setBestDistance(null)
    setResults({})
  }

  

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white p-6">
      <header className="mb-6">
        <div className="rounded-lg overflow-hidden shadow-md">
          <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 p-6">
            <h1 className="text-3xl font-extrabold text-white">TSP Visualiser — GA + ABC</h1>
            <p className="text-indigo-100 mt-1">Interactive Traveling Salesman demo with selectable algorithms</p>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* left: map (spans two columns on large screens) */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-lg shadow p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="text-sm text-gray-700">Points: <span className="font-medium">{points.length}</span></div>
              <div className="flex items-center gap-2">
                <button className="px-3 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded" onClick={() => addRandomPoints(5)}>Generate 5</button>
                <button className="px-3 py-2 bg-yellow-500 hover:bg-yellow-600 text-white rounded" onClick={() => useTestFive()}>Use test 5</button>
                <button className="px-3 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded" onClick={() => addRandomPoints(25)}>Generate 25</button>
                <button className="px-3 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded" onClick={() => addRandomPoints(50)}>Generate 50</button>
                <button className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded" onClick={() => runSolver()} disabled={running || points.length < 2}>Run</button>
                <button className="px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded" onClick={stopSolver}>Stop</button>
                
              </div>
            </div>

            <Map
              points={points}
              route={bestRoute}
              routeColor={bestAlgo ? (bestAlgo === 'hybrid' ? '#ef4444' : bestAlgo === 'ga' ? '#10b981' : '#2563eb') : '#ef4444'}
              overlays={['ga','abc','hybrid'].map((k)=> results[k] && results[k].route ? { route: results[k].route, color: k==='ga'?'#10b981': k==='abc'?'#2563eb':'#ef4444', width: 1.5, opacity: 0.9 } : null).filter(Boolean)}
              width={900}
              height={600}
            />
          </div>
        </div>

        {/* right: controls + results */}
        <aside className="space-y-4">
          <div className="bg-white rounded-lg shadow p-4">
            <h3 className="font-semibold mb-2">Algorithm</h3>
            <div className="flex flex-col gap-2">
              <label className="inline-flex items-center gap-2"><input type="radio" name="algo" checked={algo==='hybrid'} onChange={() => setAlgo('hybrid')} className="mr-1"/>Hybrid</label>
              <label className="inline-flex items-center gap-2"><input type="radio" name="algo" checked={algo==='ga'} onChange={() => setAlgo('ga')} className="mr-1"/>Genetic (GA)</label>
              <label className="inline-flex items-center gap-2"><input type="radio" name="algo" checked={algo==='abc'} onChange={() => setAlgo('abc')} className="mr-1"/>ABC (refine)</label>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2">
              <label className="text-sm">Population
                <input className="mt-1 w-full p-2 border rounded" type="number" value={params.populationSize} onChange={(e)=>setParams(p=>({...p,populationSize:Number(e.target.value)}))}/>
              </label>
              <label className="text-sm">Generations
                <input className="mt-1 w-full p-2 border rounded" type="number" value={params.generations} onChange={(e)=>setParams(p=>({...p,generations:Number(e.target.value)}))}/>
              </label>
              <label className="text-sm">Mutation
                <input className="mt-1 w-full p-2 border rounded" step="0.01" type="number" value={params.mutationRate} onChange={(e)=>setParams(p=>({...p,mutationRate:Number(e.target.value)}))}/>
              </label>
              <label className="text-sm">ABC cycles
                <input className="mt-1 w-full p-2 border rounded" type="number" value={params.abcCycles} onChange={(e)=>setParams(p=>({...p,abcCycles:Number(e.target.value)}))}/>
              </label>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-4">
            <h3 className="font-semibold">Progress</h3>
            <div className="mt-2 text-sm text-gray-700">Generation: <span className="font-medium">{progress.generation}</span></div>
            <div className="text-sm text-gray-700">Best distance: <span className="font-medium">{Number(progress.bestDistance).toFixed(2)}</span></div>
            <div className="mt-3">
              <h4 className="font-medium">Legend</h4>
              <div className="flex gap-2 mt-2 items-center">
                <span className="inline-block w-4 h-4 bg-emerald-500 rounded-sm"/> <span className="text-sm">GA</span>
                <span className="inline-block w-4 h-4 bg-blue-500 rounded-sm ml-3"/> <span className="text-sm">ABC</span>
                <span className="inline-block w-4 h-4 bg-rose-500 rounded-sm ml-3"/> <span className="text-sm">Hybrid</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-4">
            <h3 className="font-semibold">Results</h3>
            <ul className="mt-2 space-y-2 text-sm">
              {['ga','abc','hybrid'].map((k)=> (
                <li key={k} className="flex justify-between items-center">
                  <div className="capitalize">{k}</div>
                  <div>{results[k] ? `${Number(results[k].distance).toFixed(2)} • ${Math.round(results[k].time)} ms` : '- (not run)'}</div>
                </li>
              ))}
            </ul>
            {bestDistance != null && <div className="mt-3 text-sm">Final best distance: <span className="font-medium">{Number(bestDistance).toFixed(3)}</span></div>}
            <div className="mt-3">
              <h4 className="font-medium">Points (index: x, y)</h4>
              <ul className="text-sm mt-1 space-y-1">
                {points.map((p, i) => (
                  <li key={i}>{i}: ({Math.round(p.x)}, {Math.round(p.y)})</li>
                ))}
              </ul>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
