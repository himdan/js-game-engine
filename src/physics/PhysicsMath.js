function rectangleHalfExtents(shape) {
  return { hw: shape.width / 2, hh: shape.height / 2 };
}

export function pointInRectangle(px, py, record) {
  const { hw, hh } = rectangleHalfExtents(record.shape);
  return px >= record.x - hw && px <= record.x + hw && py >= record.y - hh && py <= record.y + hh;
}

export function pointInCircle(px, py, record) {
  const dx = px - record.x;
  const dy = py - record.y;
  const r = record.shape.radius;
  return dx * dx + dy * dy <= r * r;
}

export function pointInCollider(px, py, record) {
  if (record.shape.type === 'rectangle') return pointInRectangle(px, py, record);
  if (record.shape.type === 'circle') return pointInCircle(px, py, record);
  return false;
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

export function layersAllow(a, b) {
  const maskA = a.mask ?? 0xffffffff;
  const maskB = b.mask ?? 0xffffffff;
  const layerA = a.layer ?? 0;
  const layerB = b.layer ?? 0;
  const aAllowsB = (maskA & (1 << (layerB & 31))) !== 0;
  const bAllowsA = (maskB & (1 << (layerA & 31))) !== 0;
  return aAllowsB && bAllowsA;
}

export function makePairRecord(a, b) {
  const kind = pairKind(a, b);
  return Object.freeze({
    firstId: a.id,
    secondId: b.id,
    kind,
    layerA: a.layer ?? 0,
    layerB: b.layer ?? 0,
    triggerA: a.trigger === true,
    triggerB: b.trigger === true
  });
}

export function computeCurrentPairs(enabledRecords) {
  const pairs = [];
  for (let i = 0; i < enabledRecords.length; i += 1) {
    const a = enabledRecords[i];
    for (let j = i + 1; j < enabledRecords.length; j += 1) {
      const b = enabledRecords[j];
      if (a.id === b.id) continue;
      if (!layersAllow(a, b)) continue;
      if (overlaps(a, b)) {
        pairs.push(makePairRecord(a, b));
      }
    }
  }
  pairs.sort((left, right) => left.firstId - right.firstId || left.secondId - right.secondId);
  return Object.freeze(pairs);
}

export function pairKind(a, b) {
  return a.trigger || b.trigger ? 'trigger' : 'solid';
}

export function diffPairs(beforePairs, afterPairs) {
  const entered = [];
  const exited = [];
  let beforeIndex = 0;
  let afterIndex = 0;
  while (beforeIndex < beforePairs.length || afterIndex < afterPairs.length) {
    const before = beforePairs[beforeIndex];
    const after = afterPairs[afterIndex];
    if (!after || (before && (before.firstId < after.firstId || (before.firstId === after.firstId && before.secondId < after.secondId)))) {
      exited.push(Object.freeze({ firstId: before.firstId, secondId: before.secondId }));
      beforeIndex += 1;
      continue;
    }
    if (!before || (after && (after.firstId < before.firstId || (after.firstId === before.firstId && after.secondId < before.secondId)))) {
      entered.push(Object.freeze({ firstId: after.firstId, secondId: after.secondId }));
      afterIndex += 1;
      continue;
    }
    beforeIndex += 1;
    afterIndex += 1;
  }
  return { enteredPairs: Object.freeze(entered), exitedPairs: Object.freeze(exited) };
}

function isFiniteNumber(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

function normalize(nx, ny) {
  const len = Math.hypot(nx, ny);
  if (len > 0) return { x: nx / len, y: ny / len };
  return { x: 1, y: 0 };
}

export function contactInfo(a, b) {
  if (a.shape.type === 'circle' && b.shape.type === 'circle') {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    const radiusSum = a.shape.radius + b.shape.radius;
    if (dist === 0) {
      return { normalX: 1, normalY: 0, penetration: radiusSum };
    }
    return { normalX: dx / dist, normalY: dy / dist, penetration: radiusSum - dist };
  }

  if (a.shape.type === 'rectangle' && b.shape.type === 'rectangle') {
    const ah = rectangleHalfExtents(a.shape);
    const bh = rectangleHalfExtents(b.shape);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const overlapX = ah.hw + bh.hw - Math.abs(dx);
    const overlapY = ah.hh + bh.hh - Math.abs(dy);
    if (overlapX <= 0 || overlapY <= 0) return null;
    if (overlapX < overlapY) {
      const sign = dx === 0 ? 1 : Math.sign(dx);
      return { normalX: sign, normalY: 0, penetration: overlapX };
    }
    const sign = dy === 0 ? 1 : Math.sign(dy);
    return { normalX: 0, normalY: sign, penetration: overlapY };
  }

  const rect = a.shape.type === 'rectangle' ? a : b;
  const circle = a.shape.type === 'circle' ? a : b;
  const half = rectangleHalfExtents(rect.shape);
  const closestX = Math.max(rect.x - half.hw, Math.min(circle.x, rect.x + half.hw));
  const closestY = Math.max(rect.y - half.hh, Math.min(circle.y, rect.y + half.hh));
  let dx = circle.x - closestX;
  let dy = circle.y - closestY;
  let distSq = dx * dx + dy * dy;
  let inside = false;
  if (distSq === 0) {
    // circle center inside or on rect centerline/edge projection; use axis from rect center
    dx = circle.x - rect.x;
    dy = circle.y - rect.y;
    distSq = dx * dx + dy * dy;
    inside = true;
    if (distSq === 0) {
      // exact center overlap
      const n = rect === a ? { x: 1, y: 0 } : { x: -1, y: 0 };
      return { normalX: n.x, normalY: n.y, penetration: circle.shape.radius + Math.min(half.hw, half.hh) };
    }
  } else {
    // if circle center is inside rectangle, closest point equals center
    inside = Math.abs(circle.x - rect.x) < half.hw && Math.abs(circle.y - rect.y) < half.hh;
  }
  const dist = Math.sqrt(distSq);
  if (dist === 0) return null;
  let normalX = dx / dist;
  let normalY = dy / dist;
  let penetration = circle.shape.radius - dist;
  if (inside) {
    normalX = -normalX;
    normalY = -normalY;
    penetration = circle.shape.radius + dist;
  }
  // normal should point from a to b
  if (rect === b) {
    normalX = -normalX;
    normalY = -normalY;
  }
  return { normalX, normalY, penetration };
}

export function canRespond(record) {
  return record.bodyType === 'DYNAMIC';
}

export function resolvePairResponse(a, b) {
  const info = contactInfo(a, b);
  if (!info || info.penetration <= 0) return { changed: false };
  const normalX = info.normalX;
  const normalY = info.normalY;
  const invA = a.bodyType === 'DYNAMIC' ? 1 / a.mass : 0;
  const invB = b.bodyType === 'DYNAMIC' ? 1 / b.mass : 0;
  const invSum = invA + invB;
  if (invSum === 0) return { changed: false };

  const rvx = b.velocityX - a.velocityX;
  const rvy = b.velocityY - a.velocityY;
  const vn = rvx * normalX + rvy * normalY;

  let changed = false;
  if (vn < 0) {
    const e = Math.min(a.restitution, b.restitution);
    const j = -(1 + e) * vn / invSum;
    const impulseX = j * normalX;
    const impulseY = j * normalY;
    if (invA > 0) {
      a.velocityX -= impulseX * invA;
      a.velocityY -= impulseY * invA;
      changed = true;
    }
    if (invB > 0) {
      b.velocityX += impulseX * invB;
      b.velocityY += impulseY * invB;
      changed = true;
    }
  }

  // positional correction using current penetration; recompute not necessary for simple pass
  const correctionX = (info.penetration / invSum) * normalX;
  const correctionY = (info.penetration / invSum) * normalY;
  if (invA > 0) {
    a.x -= correctionX * invA;
    a.y -= correctionY * invA;
    changed = true;
  }
  if (invB > 0) {
    b.x += correctionX * invB;
    b.y += correctionY * invB;
    changed = true;
  }

  for (const value of [a.x, a.y, a.velocityX, a.velocityY, b.x, b.y, b.velocityX, b.velocityY]) {
    if (!isFiniteNumber(value)) return { changed: false, nonFinite: true };
  }
  return { changed };
}
