// The wall behind the game, and behind the phone's cards: blue tiles, as in a juice bar. Now and then a tile has a slice of citrus on it.
// It is painted once and see-through, on top of the plain blue and the soft light that the pages have in their styles.
'use strict';

// width, height: what to cover, in CSS pixels. edge: how far the canvas sticks out around that.
// unit: CSS pixels per unit of drawing. floor: where the lowest row of tiles ends, in units.
function paintWall(canvas, { width, height, unit, sharp = 1, edge = 0, floor = height / unit }) {
  const c = canvas.getContext('2d'), SIZE = 112, W = width / unit, out = edge / unit, half = Math.ceil((W / 2 + out) / SIZE);
  canvas.width = Math.round((width + 2 * edge) * sharp); canvas.height = Math.round((height + 2 * edge) * sharp);
  const dots = v => Math.round((v + out) * unit * sharp), line = Math.max(1, Math.round(3 * unit * sharp));      // whole pixels keep the lines sharp
  const dice = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };      // loaded: the same wall every time

  for (let row = 0, y = floor - SIZE; y > -SIZE - out; y -= SIZE, row++) {
    for (let col = -half; col <= half; col++) {
      const x = W / 2 + (col - .5) * SIZE, l = dots(x), t = dots(y), w = dots(x + SIZE) - l, h = dots(y + SIZE) - t, tone = dice(row, col) - .5;
      c.fillStyle = tone < 0 ? `rgba(8, 30, 88, ${-tone * .165})` : `rgba(165, 205, 255, ${tone * .094})`; c.fillRect(l, t, w, h);
      c.fillStyle = 'rgba(10, 36, 100, .187)'; c.fillRect(l, t, w, line); c.fillRect(l, t + line, line, h - line);
      c.fillStyle = 'rgba(190, 220, 255, .072)'; c.fillRect(l + line, t + line, w - line, line); c.fillRect(l + line, t + 2 * line, line, h - 2 * line);
      if (row % 2 && (col - row + 401) % 4 === 0 && y > 130) {      // not in the top row, behind the score and the order
        c.save(); c.translate(l + (w + line) / 2, t + (h + line) / 2); c.rotate((dice(col, row) - .5) * .8); c.fillStyle = 'rgba(170, 208, 255, .094)'; paintCitrus(c, w * .36); c.restore();
      }
    }
  }
}

function paintCitrus(c, R) {
  const round = Math.PI * 2, rind = new Path2D(); rind.arc(0, 0, R, 0, round); rind.moveTo(R * .86, 0); rind.arc(0, 0, R * .86, 0, round); c.fill(rind, 'evenodd');
  for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(R * .1, 0); c.lineTo(R * .7, -R * .235); c.quadraticCurveTo(R * .82, 0, R * .7, R * .235); c.closePath(); c.fill(); c.rotate(round / 8); }
}
