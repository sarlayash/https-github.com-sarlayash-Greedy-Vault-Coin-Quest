export interface CoinSolution {
  minCoins: number;
  bestNextCoins: number[];
  largestValidCoin: number | null;
}

/**
 * Exact bounded shortest-path solver for remaining target value given finite or unlimited coin stocks.
 * Guarantees accurate par counts and optimal next-coin guidance even when stocks are limited
 * or non-canonical coin sets create greedy traps.
 */
export function solveRemainingCoins(
  remainingTarget: number,
  denominations: number[],
  remainingStock: Record<number, number | undefined>
): CoinSolution {
  if (remainingTarget <= 0) {
    return { minCoins: 0, bestNextCoins: [], largestValidCoin: null };
  }

  const sortedDesc = [...denominations].sort((a, b) => b - a);
  const availableCoins = sortedDesc.filter((coin) => {
    const stock = remainingStock[coin];
    return coin <= remainingTarget && (stock === undefined || stock > 0);
  });

  const largestValidCoin = availableCoins.length > 0 ? availableCoins[0] : null;

  // Bounded BFS over (remainingSum, stockTupleKey) -> minimum steps
  // Since targets are <= 300 and coin counts per round <= 12, BFS is instant (<1ms).
  const finiteCoins = sortedDesc.filter((c) => remainingStock[c] !== undefined);

  const initialCounts = finiteCoins.map((c) => remainingStock[c] ?? 0);

  interface Node {
    sum: number;
    counts: number[];
    dist: number;
    firstCoin: number | null;
  }

  const encode = (sum: number, counts: number[]) =>
    counts.length === 0 ? `${sum}` : `${sum}|${counts.join(',')}`;

  const visited = new Map<string, number>();
  const queue: Node[] = [{ sum: remainingTarget, counts: initialCounts, dist: 0, firstCoin: null }];
  visited.set(encode(remainingTarget, initialCounts), 0);

  let bestDist = Infinity;
  const bestFirstCoins = new Set<number>();

  let head = 0;
  while (head < queue.length) {
    const current = queue[head++];
    if (current.dist >= bestDist) {
      continue;
    }

    for (const coin of sortedDesc) {
      if (coin > current.sum) continue;

      const finiteIdx = finiteCoins.indexOf(coin);
      let nextCounts = current.counts;
      if (finiteIdx !== -1) {
        if (current.counts[finiteIdx] <= 0) continue;
        nextCounts = [...current.counts];
        nextCounts[finiteIdx] -= 1;
      }

      const nextSum = current.sum - coin;
      const nextDist = current.dist + 1;
      const firstCoin = current.firstCoin ?? coin;

      if (nextSum === 0) {
        if (nextDist < bestDist) {
          bestDist = nextDist;
          bestFirstCoins.clear();
          bestFirstCoins.add(firstCoin);
        } else if (nextDist === bestDist) {
          bestFirstCoins.add(firstCoin);
        }
        continue;
      }

      const key = encode(nextSum, nextCounts);
      const prevDist = visited.get(key);
      if (prevDist === undefined || nextDist < prevDist) {
        visited.set(key, nextDist);
        queue.push({ sum: nextSum, counts: nextCounts, dist: nextDist, firstCoin });
      } else if (nextDist === prevDist && current.dist === 0) {
        // Also explore alternate optimal first moves at depth 1
        queue.push({ sum: nextSum, counts: nextCounts, dist: nextDist, firstCoin });
      }
    }
  }

  return {
    minCoins: bestDist === Infinity ? -1 : bestDist,
    bestNextCoins: Array.from(bestFirstCoins).sort((a, b) => b - a),
    largestValidCoin,
  };
}
