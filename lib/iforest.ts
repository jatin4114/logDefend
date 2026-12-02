import { mulberry32, type Rng } from "./prng";

/**
 * Isolation Forest (Liu, Ting & Zhou, 2008).
 * Anomalies are few and different, so random axis-aligned splits isolate them
 * in fewer steps. Score s(x) = 2^(-E[h(x)] / c(ψ)); s → 1 means anomalous.
 */

type Node =
  | { leaf: true; size: number }
  | { leaf: false; feature: number; split: number; left: Node; right: Node };

const EULER = 0.5772156649;

/** average path length of an unsuccessful BST search over n points */
export function c(n: number) {
  if (n <= 1) return 0;
  if (n === 2) return 1;
  return 2 * (Math.log(n - 1) + EULER) - (2 * (n - 1)) / n;
}

function build(X: number[][], idx: number[], depth: number, maxDepth: number, rng: Rng): Node {
  if (depth >= maxDepth || idx.length <= 1) return { leaf: true, size: idx.length };
  const dims = X[0].length;

  // try a few features until we find one with spread
  for (let attempt = 0; attempt < dims; attempt++) {
    const f = Math.floor(rng() * dims);
    let min = Infinity;
    let max = -Infinity;
    for (const i of idx) {
      const v = X[i][f];
      if (v < min) min = v;
      if (v > max) max = v;
    }
    if (max > min) {
      const split = min + rng() * (max - min);
      const left: number[] = [];
      const right: number[] = [];
      for (const i of idx) (X[i][f] < split ? left : right).push(i);
      return {
        leaf: false,
        feature: f,
        split,
        left: build(X, left, depth + 1, maxDepth, rng),
        right: build(X, right, depth + 1, maxDepth, rng),
      };
    }
  }
  return { leaf: true, size: idx.length };
}

function pathLength(x: number[], node: Node, depth: number): number {
  if (node.leaf) return depth + c(node.size);
  return pathLength(x, x[node.feature] < node.split ? node.left : node.right, depth + 1);
}

export type ForestOptions = { trees?: number; sampleSize?: number; seed?: number };

export function isolationForest(X: number[][], { trees = 100, sampleSize = 256, seed = 42 }: ForestOptions = {}) {
  const rng = mulberry32(seed);
  const n = X.length;
  const psi = Math.min(sampleSize, n);
  const maxDepth = Math.ceil(Math.log2(Math.max(psi, 2)));
  const forest: Node[] = [];

  for (let t = 0; t < trees; t++) {
    // sample without replacement (partial Fisher–Yates)
    const pool = Array.from({ length: n }, (_, i) => i);
    for (let i = 0; i < psi; i++) {
      const j = i + Math.floor(rng() * (n - i));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    forest.push(build(X, pool.slice(0, psi), 0, maxDepth, rng));
  }

  const cn = c(psi);
  return X.map((x) => {
    let total = 0;
    for (const tree of forest) total += pathLength(x, tree, 0);
    return Math.pow(2, -(total / forest.length) / cn);
  });
}
