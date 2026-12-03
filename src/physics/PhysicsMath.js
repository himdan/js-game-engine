function rectangleHalfExtents(shape) {
  return { hw: shape.width / 2, hh: shape.height / 2 };
}

export function overlaps(a, b) {
  if (a.shape.type === 'rectangle' && b.shape.type === 'rectangle') {
    const ah = rectangleHalfExtents(a.shape);
    const bh = rectangleHalfExtents(b.shape);
    return (
      Math.abs(a.x - b.x) < ah.hw + bh.hw && Math.abs(a.y - b.y) < ah.hh + bh.hh
    );
  }
  if (a.shape.type === 'circle' && b.shape.type === 'circle') {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const radiusSum = a.shape.radius + b.shape.radius;
    return dx * dx + dy * dy < radiusSum * radiusSum;
  }
  const rectangle = a.shape.type === 'rectangle' ? a : b;
  const circle = a.shape.type === 'circle' ? a : b;
  const half = rectangleHalfExtents(rectangle.shape);
  const qx = Math.max(
    rectangle.x - half.hw,
    Math.min(circle.x, rectangle.x + half.hw)
  );
  const qy = Math.max(
    rectangle.y - half.hh,
    Math.min(circle.y, rectangle.y + half.hh)
  );
  const dx = circle.x - qx;
  const dy = circle.y - qy;
  return dx * dx + dy * dy < circle.shape.radius * circle.shape.radius;
}

export function pairRecord(firstId, secondId) {
  return Object.freeze({ firstId, secondId });
}

export function comparePairs(a, b) {
  return a.firstId === b.firstId ? a.secondId - b.secondId : a.firstId - b.firstId;
}

export function computeCurrentPairs(records) {
  const pairs = [];
  for (let i = 0; i < records.length; i += 1) {
    const a = records[i];
    for (let j = i + 1; j < records.length; j += 1) {
      const b = records[j];
      if (overlaps(a, b)) {
        pairs.push(pairRecord(a.id, b.id));
      }
    }
  }
  pairs.sort(comparePairs);
  return Object.freeze(pairs);
}

export function pairKey(pair) {
  return `${pair.firstId}:${pair.secondId}`;
}

export function diffPairs(beforePairs, afterPairs) {
  const before = new Set(beforePairs.map(pairKey));
  const after = new Set(afterPairs.map(pairKey));
  const entered = [];
  const exited = [];
  for (const pair of afterPairs) {
    if (!before.has(pairKey(pair))) {
      entered.push(pair);
    }
  }
  for (const pair of beforePairs) {
    if (!after.has(pairKey(pair))) {
      exited.push(pair);
    }
  }
  entered.sort(comparePairs);
  exited.sort(comparePairs);
  return {
    enteredPairs: Object.freeze(entered),
    exitedPairs: Object.freeze(exited)
  };
}
