// Lighter shapes, worked out in a thread of its own so that no picture waits for them. The edge that matters least is folded, over and
// over, until the next one would move the surface further than allowed: the quadrics of Garland and Heckbert, over place, light and
// paint together. The points stay as they are, so a lighter shape is only a shorter list of triangles.

// reads: what is known of each point, the place first, as { array, size, weight }. limit: how far the surface may move.
export function fold({ index, reads, limit }) {
  const S = reads.reduce((sum, { size }) => sum + size, 0), K = (S * (S + 1)) / 2 + S + 1
  // Points that are alike in everything are one.
  const alike = new Map(), first = [], rows = [], own = new Uint32Array(reads[0].array.length / 3)
  for (let i = 0; i < own.length; i++) {
    const row = []
    for (const { array, size, weight } of reads) for (let k = 0; k < size; k++) row.push(array[i * size + k] * weight)
    const key = row.map((v) => Math.round(v * 1e5)).join()
    if (!alike.has(key)) { alike.set(key, first.length); first.push(i); rows.push(...row) }
    own[i] = alike.get(key)
  }
  const n = first.length, at = Float64Array.from(rows), T = Uint32Array.from(index, (i) => own[i]), gone = new Uint8Array(T.length / 3)
  // For each point the sum of its quadrics and of their weights, and the triangles around it.
  const Q = new Float64Array(n * K), W = new Float64Array(n), around = Array.from({ length: n }, () => []), edges = new Map()
  const q = new Float64Array(K), m = new Float64Array(S), e = new Float64Array(S), f = new Float64Array(S)
  // Leaves in out the way from a to b, at right angles to other if there is one, and returns how long it was.
  const way = (out, a, b, other) => {
    let dot = 0, long = 0
    for (let i = 0; i < S; i++) { out[i] = at[b * S + i] - at[a * S + i]; if (other) dot += out[i] * other[i] }
    for (let i = 0; i < S; i++) { if (other) out[i] -= dot * other[i]; long += out[i] * out[i] }
    long = Math.sqrt(long)
    for (let i = 0; i < S; i++) out[i] /= long || 1
    return long
  }
  // Leaves in q the square of the distance to the plane through p along e and f, or to the line along e alone.
  const flat = (p, both) => {
    let k = 0, last = 0
    m.fill(0)
    for (let i = 0; i < S; i++) for (let j = i; j < S; j++) {
      const v = q[k++] = (i === j) - e[i] * e[j] - (both ? f[i] * f[j] : 0)
      m[i] -= v * at[p * S + j]
      if (i !== j) m[j] -= v * at[p * S + i]
    }
    for (let i = 0; i < S; i++) { q[k++] = m[i]; last -= m[i] * at[p * S + i] }
    q[k] = last
  }
  const add = (p, weight) => { for (let k = 0; k < K; k++) Q[p * K + k] += q[k] * weight; W[p] += weight }
  for (let t = 0; t < T.length; t += 3) {
    const a = T[t], b = T[t + 1], c = T[t + 2]
    if (a === b || b === c || c === a) { gone[t / 3] = 1; continue }
    const area = way(e, a, b) * way(f, a, c, e)
    flat(a, true)
    for (const [p, r] of [[a, b], [b, c], [c, a]]) {
      const key = Math.min(p, r) * n + Math.max(p, r)
      around[p].push(t)
      add(p, area)
      edges.set(key, (edges.get(key) ?? 0) + 1)
    }
  }
  // The rim of an open sheet keeps its line.
  for (const [key, many] of edges) if (many === 1) {
    const a = Math.floor(key / n), b = key % n, long = way(e, a, b)
    flat(a, false)
    add(a, long * long)
    add(b, long * long)
  }
  // How far, in the mean, the surface around a and b would move if a went where b is.
  const moves = (a, b) => {
    const s = a * K, t = b * K, v = b * S
    let sum = 0, k = 0
    for (let i = 0; i < S; i++) { let row = 0; for (let j = i; j < S; j++, k++) row += (Q[s + k] + Q[t + k]) * at[v + j] * (i === j ? 1 : 2); sum += row * at[v + i] }
    for (let i = 0; i < S; i++, k++) sum += 2 * (Q[s + k] + Q[t + k]) * at[v + i]
    return Math.sqrt(Math.max(0, sum + Q[s + k] + Q[t + k]) / (W[a] + W[b] || 1))
  }
  // The folds in question, the least of them on top. One whose points have changed since is void, and those too far are never listed.
  const heap = [], turn = new Uint32Array(n)
  const offer = (a, b) => {
    const there = moves(a, b), back = moves(b, a), much = Math.min(there, back)
    if (much > limit) return
    const fold = there <= back ? { much, a, b, i: turn[a], j: turn[b] } : { much, a: b, b: a, i: turn[b], j: turn[a] }
    let i = heap.length
    for (let up; i && heap[up = (i - 1) >> 1].much > much; i = up) heap[i] = heap[up]
    heap[i] = fold
  }
  const take = () => {
    const top = heap[0], last = heap.pop()
    if (!heap.length) return top
    let i = 0
    for (let c; (c = i * 2 + 1) < heap.length; i = c) {
      if (c + 1 < heap.length && heap[c + 1].much < heap[c].much) c++
      if (heap[c].much >= last.much) break
      heap[i] = heap[c]
    }
    heap[i] = last
    return top
  }
  const has = (t, p) => T[t] === p || T[t + 1] === p || T[t + 2] === p
  const facing = (a, b, c) => {
    const [x, y, z, r, s, t] = [b, c].flatMap((p) => [0, 1, 2].map((k) => at[p * S + k] - at[a * S + k]))
    return [y * t - z * s, z * r - x * t, x * s - y * r]
  }
  for (const key of edges.keys()) offer(Math.floor(key / n), key % n)
  while (heap.length) {
    const { a, b, i, j } = take()
    if (turn[a] !== i || turn[b] !== j) continue
    // No triangle may turn over.
    if (around[a].some((t) => {
      if (gone[t / 3] || has(t, b)) return false
      const was = [T[t], T[t + 1], T[t + 2]], [x, y, z] = facing(...was), [u, v, w] = facing(...was.map((p) => (p === a ? b : p)))
      return x * u + y * v + z * w < 0.25 * Math.hypot(x, y, z) * Math.hypot(u, v, w)
    })) continue
    for (const t of around[a]) {
      if (gone[t / 3]) continue
      if (has(t, b)) { gone[t / 3] = 1; continue }
      for (let k = 0; k < 3; k++) if (T[t + k] === a) T[t + k] = b
      around[b].push(t)
    }
    around[a] = []
    around[b] = around[b].filter((t) => !gone[t / 3])
    for (let k = 0; k < K; k++) Q[b * K + k] += Q[a * K + k]
    W[b] += W[a]
    turn[a]++
    turn[b]++
    for (const p of new Set(around[b].flatMap((t) => [T[t], T[t + 1], T[t + 2]]))) if (p !== b) offer(p, b)
  }
  return new (own.length > 65535 ? Uint32Array : Uint16Array)([...gone].flatMap((over, t) => (over ? [] : [first[T[t * 3]], first[T[t * 3 + 1]], first[T[t * 3 + 2]]])))
}
globalThis.onmessage = ({ data }) => postMessage(fold(data))
