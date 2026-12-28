'use strict';
/* Studio v12 — free in-browser white/light background removal.
   Idea: generate character/object (sun, moon, animal, nature) on a plain
   white background in Google Flow, upload here, 1 tap -> transparent
   cutout PNG layer for keyframe rise in the black-bar centre band.
   Method: flood-fill from the image edges through near-white / light
   low-saturation pixels only, so white parts INSIDE the character
   (saree, dress, moon face) that are enclosed by an outline survive.
   Feather = soft alpha ramp at the edge; decontamination un-blends the
   white fringe so no white halo shows on dark scenes. No server, no
   credits, no inbuilt material — runs on the user's own upload. */
(function (root) {
  function sampleBorder(data, w, h) {
    /* median-ish border colour (robust to a character touching an edge) */
    const rs = [], gs = [], bs = [];
    const step = Math.max(1, Math.floor(Math.max(w, h) / 200));
    const push = i => { rs.push(data[i]); gs.push(data[i + 1]); bs.push(data[i + 2]); };
    for (let x = 0; x < w; x += step) { push(x * 4); push(((h - 1) * w + x) * 4); }
    for (let y = 0; y < h; y += step) { push(y * w * 4); push((y * w + w - 1) * 4); }
    const med = a => { a.sort((p, q) => p - q); return a[Math.floor(a.length / 2)] || 255; };
    return [med(rs), med(gs), med(bs)];
  }

  /* data: Uint8ClampedArray RGBA, modified in place.
     opts.tolerance 0..100 (default 34): how far from the border colour /
       how grey a pixel may be and still count as background.
     opts.feather 0..8 px (default 2): soft edge width.
     Returns {removed,total,border:[r,g,b],bbox:{x0,y0,x1,y1}|null} */
  function removeLightBackground(data, w, h, opts) {
    opts = opts || {};
    const tol = Math.max(0, Math.min(100, opts.tolerance == null ? 34 : opts.tolerance));
    const feather = Math.max(0, Math.min(8, Math.round(opts.feather == null ? 2 : opts.feather)));
    const n = w * h;
    const border = sampleBorder(data, w, h);
    const [br, bg, bb] = border;
    const borderLight = Math.min(br, bg, bb);
    /* Background candidate: close to the sampled border colour, OR very
       light + low saturation (white/grey gradient + soft shadow). The
       lightness floor scales with tolerance; saturation cap stops pale
       skin / cream saree at the edge being eaten at default tolerance. */
    const distMax = 18 + tol * 2.4;              // colour distance budget
    const lightFloor = 252 - tol * 1.15;         // min-channel floor
    const satMax = 14 + tol * 0.85;              // max channel spread
    const candidate = new Uint8Array(n);
    for (let p = 0; p < n; p++) {
      const i = p * 4, r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
      if (a < 12) { candidate[p] = 1; continue; }
      const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
      const dist = Math.hypot(r - br, g - bg, b - bb);
      if ((dist <= distMax && mn >= borderLight - 30 - tol) ||
          (mn >= lightFloor && mx - mn <= satMax)) candidate[p] = 1;
    }
    /* Flood fill from every border pixel through candidates only. */
    const removed = new Uint8Array(n);
    const stack = [];
    const seed = p => { if (candidate[p] && !removed[p]) { removed[p] = 1; stack.push(p); } };
    for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
    while (stack.length) {
      const p = stack.pop(), x = p % w, y = (p / w) | 0;
      if (x > 0) seed(p - 1);
      if (x < w - 1) seed(p + 1);
      if (y > 0) seed(p - w);
      if (y < h - 1) seed(p + w);
    }
    /* Distance (in px, capped) from each kept pixel to removed region,
       via BFS layers — drives the feather ramp + decontamination. */
    const dist = new Int16Array(n).fill(-1);
    let frontier = [];
    for (let p = 0; p < n; p++) if (removed[p]) { dist[p] = 0; frontier.push(p); }
    const maxD = Math.max(feather, 1) + 1;
    for (let d = 1; d <= maxD && frontier.length; d++) {
      const next = [];
      for (const p of frontier) {
        const x = p % w, y = (p / w) | 0;
        const visit = q => { if (dist[q] < 0) { dist[q] = d; next.push(q); } };
        if (x > 0) visit(p - 1);
        if (x < w - 1) visit(p + 1);
        if (y > 0) visit(p - w);
        if (y < h - 1) visit(p + w);
      }
      frontier = next;
    }
    let removedCount = 0, x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let p = 0; p < n; p++) {
      const i = p * 4;
      if (removed[p]) { data[i + 3] = 0; removedCount++; continue; }
      const d = dist[p];
      if (d > 0 && d <= feather) {
        /* soft edge: alpha ramps up away from the background */
        const keep = feather === 0 ? 1 : (d / (feather + 0.5));
        const a0 = data[i + 3] / 255;
        const a = a0 * Math.min(1, keep + 0.18);
        /* decontaminate: undo white blend  c = a*fg + (1-a)*bg  */
        if (a > 0.04 && a < 0.985) {
          for (let c = 0; c < 3; c++) {
            const bgc = border[c];
            data[i + c] = Math.max(0, Math.min(255, Math.round((data[i + c] - (1 - a) * bgc) / a)));
          }
        }
        data[i + 3] = Math.round(a * 255);
      } else if (d === feather + 1 || (feather === 0 && d === 1)) {
        /* first fully-kept ring: still strip residual white fringe on
           near-white edge pixels (halo on dark scenes) */
        const mn = Math.min(data[i], data[i + 1], data[i + 2]);
        const mx = Math.max(data[i], data[i + 1], data[i + 2]);
        if (mn > 205 && mx - mn < 42) {
          const a = 0.82;
          for (let c = 0; c < 3; c++)
            data[i + c] = Math.max(0, Math.min(255, Math.round((data[i + c] - (1 - a) * border[c]) / a)));
          data[i + 3] = Math.round(data[i + 3] * a);
        }
      }
      if (data[i + 3] > 8) {
        const x = p % w, y = (p / w) | 0;
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    return {
      removed: removedCount, total: n, border,
      bbox: x1 < 0 ? null : { x0, y0, x1, y1 },
    };
  }

  /* Fraction of pixels already transparent (already a cutout PNG). */
  function transparentFraction(data, w, h) {
    let t = 0; const n = w * h, step = Math.max(1, Math.floor(n / 60000));
    let seen = 0;
    for (let p = 0; p < n; p += step) { seen++; if (data[p * 4 + 3] < 245) t++; }
    return seen ? t / seen : 0;
  }

  const api = { removeLightBackground, transparentFraction, sampleBorder };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TLSBgRemove = api;
})(typeof window !== 'undefined' ? window : globalThis);
