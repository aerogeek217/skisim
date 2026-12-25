// What the camera can see and how far each shadow layer reaches, so nothing is worked out or drawn that wouldn't show.
import * as THREE from 'three';
const F = new THREE.Frustum(), M = new THREE.Matrix4(), P = new Float64Array(16), C = new Float64Array(3), S = [0, 1, 2].map(() => new Float64Array(7)); let all = true;
export const view = {
  update(cam, everything) { F.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (let i = 0; i < 4; i++) { const p = F.planes[i]; P[i * 4] = p.normal.x; P[i * 4 + 1] = p.normal.y; P[i * 4 + 2] = p.normal.z; P[i * 4 + 3] = p.constant; } C[0] = cam.position.x; C[1] = cam.position.y; C[2] = cam.position.z; all = everything; },
  // is a ball of radius r (at least partly) in the picture? The camera may turn before the picture is drawn, so allow a little extra.
  sees(x, y, z, r) { if (all) return true; const m = -(r + .1 * Math.sqrt((x - C[0]) ** 2 + (y - C[1]) ** 2 + (z - C[2]) ** 2)); return P[0] * x + P[1] * y + P[2] * z + P[3] >= m && P[4] * x + P[5] * y + P[6] * z + P[7] >= m && P[8] * x + P[9] * y + P[10] * z + P[11] >= m && P[12] * x + P[13] * y + P[14] * z + P[15] >= m; },
  layer(i, c, d, r) { const a = S[i]; a[0] = c.x; a[1] = c.y; a[2] = c.z; a[3] = d.x; a[4] = d.y; a[5] = d.z; a[6] = r; },
  // the closest shadow layer something can cast into: 0, 1 or 2, or 3 for none
  shade(x, y, z, r) { if (all) return 0; for (let i = 0; i < 3; i++) { const a = S[i], X = x - a[0], Y = y - a[1], Z = z - a[2], t = X * a[3] + Y * a[4] + Z * a[5], q = a[6] + r + 3; if (X * X + Y * Y + Z * Z - t * t < q * q) return i; } return 3; },
};
// Keep a list sorted by shadow layer while it's being filled, so each layer can draw just the first few. b: where each layer ends. Returns the slot to write.
export function slot(b, n, c, move) { let hole = n; for (let q = 2; q >= c; q--) { if (b[q] !== hole) move(b[q], hole); hole = b[q]++; } return hole; }
