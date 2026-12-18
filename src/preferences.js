// Independent of the DOM and MIDI. A row is (features of preferred take) - (features of other).
const inner = (x, y) => x.reduce((sum, v, j) => sum + v * y[j], 0);
const logistic = s => 1 / (1 + Math.exp(-s));

function lowerFactor(matrix) {
  const L = matrix.map(row => row.map(() => 0));
  for (let i = 0; i < L.length; i++) {
    for (let j = 0; j <= i; j++) {
      let x = matrix[i][j];
      for (let k = 0; k < j; k++) x -= L[i][k] * L[j][k];
      L[i][j] = i === j ? Math.sqrt(x) : x / L[j][j];
    }
  }
  return L;
}

function forward(L, b) {
  const out = b.slice();
  for (let i = 0; i < L.length; i++) {
    for (let j = 0; j < i; j++) out[i] -= L[i][j] * out[j];
    out[i] /= L[i][i];
  }
  return out;
}

function solve(L, b) {
  const out = forward(L, b);
  for (let i = L.length - 1; i >= 0; i--) {
    for (let j = i + 1; j < L.length; j++) out[i] -= L[j][i] * out[j];
    out[i] /= L[i][i];
  }
  return out;
}

export function fitPreferences(history, dimension, precision = 1) {
  if (!(precision > 0) || !Number.isFinite(precision)) throw Error("Invalid prior precision.");
  const rows = history.map(h => h.delta);
  if (rows.some(row => row.length !== dimension || !row.every(Number.isFinite))) {
    throw Error("Incompatible feature vector.");
  }
  // Gaussian prior. Compute the posterior mode with damped Newton steps.
  let w = Array(dimension).fill(0);
  function objective(v) {
    let result = precision * inner(v, v) / 2;
    for (const x of rows) {
      const s = -inner(v, x);
      result += Math.max(0, s) + Math.log1p(Math.exp(-Math.abs(s)));
    }
    return result;
  }
  function derivatives(v) {
    const g = v.map(a => precision * a);
    const H = v.map((_, i) => v.map((_, j) => i === j ? precision : 0));
    for (const x of rows) {
      const p = logistic(inner(v, x));
      for (let i = 0; i < dimension; i++) {
        g[i] += (p - 1) * x[i];
        const b = p * (1 - p) * x[i];
        for (let j = 0; j <= i; j++) H[i][j] += b * x[j];
      }
    }
    return {g, L: lowerFactor(H)};
  }
  let state = derivatives(w);
  for (let it = 0; it < 24 && inner(state.g, state.g) > 1e-20; it++) {
    const step = solve(state.L, state.g);
    const previous = objective(w);
    let trial;
    for (let t = 1; t > 1e-8; t /= 2) {
      const next = w.map((a, i) => a - t * step[i]);
      if (objective(next) <= previous - 1e-4 * t * inner(step, state.g)) {
        trial = next;
        break;
      }
    }
    if (!trial) break;
    w = trial;
    state = derivatives(w);
  }
  // In the Laplace approximation, posterior precision = L L^T.
  function compare(delta) {
    const z = forward(state.L, delta);
    const variance = inner(z, z);
    const logOdds = inner(w, delta);
    const p = logistic(logOdds);
    // Local log-determinant gain from a rank-one Fisher information update.
    const gain = 0.5 * Math.log1p(variance * p * (1 - p));
    return {logOdds, variance, gain};
  }
  return {mode: w, compare};
}

// Quality is a presentation heuristic. It contributes no synthetic observations.
export function suggest(pool, base, history, visited, strategy) {
  if (!pool.length) return [];
  const posterior = fitPreferences(history, pool[0].x.length);
  const explored = new Set(visited);
  const gainWeight = [0.12, 1.0, 2.1][strategy];
  const scored = pool.map(c => {
    const delta = base ? c.x.map((x, j) => x - base.x[j]) : c.x;
    const distance = base ? Math.sqrt(inner(delta, delta)) : 0;
    const {logOdds, gain} = posterior.compare(delta);
    const exploration = base ? gainWeight * gain : 0;
    const variety = explored.has(c.cell) ? 0 : [0, 0.19, 0.38][strategy];
    const score = 3 * c.quality + logOdds + exploration + variety -
      (strategy === 0 ? 0.68 * distance : 0);
    return {c, score};
  });
  return scored.sort((a, b) => b.score - a.score).map(item => item.c);
}
