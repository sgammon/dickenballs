// A small GIF89a writer: one shared palette, frames that cover only what changed, endless loop.
const transparent = 255;

// Sort colors into 32×32×32 cells, keeping each cell's true average.
export function histogram() {
  const count = new Float64Array(32768),
    sums = new Float64Array(32768 * 3);
  return {
    add(pixels, pos, weight = 1) {
      const cell =
        ((pixels[pos] >> 3) << 10) |
        ((pixels[pos + 1] >> 3) << 5) |
        (pixels[pos + 2] >> 3);
      count[cell] += weight;
      for (let k = 0; k < 3; k++) sums[cell * 3 + k] += pixels[pos + k] * weight;
    },
    // Up to 255 colors. The commonest cells keep their exact color, so flat
    // areas stay flat. Median cut shares the rest among the remaining slots.
    palette() {
      const cells = [];
      for (let i = 0; i < 32768; i++)
        if (count[i])
          cells.push({
            n: count[i],
            c: [0, 1, 2].map((k) => sums[i * 3 + k] / count[i]),
          });
      cells.sort((a, b) => b.n - a.n);
      const mean = (group) => {
        const total = group.reduce((t, cell) => t + cell.n, 0);
        return [0, 1, 2].map((k) =>
          Math.round(group.reduce((t, cell) => t + cell.c[k] * cell.n, 0) / total),
        );
      };
      const exact = cells.length <= 255 ? 255 : 48;
      const colors = cells.slice(0, exact).map((cell) => mean([cell]));
      let boxes = cells.length > exact ? [cells.slice(exact)] : [];
      const spread = (box) => {
        let axis = 0,
          widest = -1;
        for (let k = 0; k < 3; k++) {
          let low = 255,
            high = 0;
          for (const cell of box) {
            if (cell.c[k] < low) low = cell.c[k];
            if (cell.c[k] > high) high = cell.c[k];
          }
          if (high - low > widest) (widest = high - low), (axis = k);
        }
        return { axis, widest };
      };
      while (boxes.length && boxes.length < 255 - exact) {
        let pick = -1,
          best = 0,
          along = 0;
        boxes.forEach((box, i) => {
          if (box.length < 2) return;
          const { axis, widest } = spread(box);
          if (widest > best) (best = widest), (pick = i), (along = axis);
        });
        if (pick < 0) break;
        const box = boxes[pick].sort((a, b) => a.c[along] - b.c[along]);
        const half = box.reduce((t, cell) => t + cell.n, 0) / 2;
        let cut = 0,
          seen = 0;
        while (cut < box.length - 1 && seen + box[cut].n <= half)
          seen += box[cut++].n;
        cut = Math.max(1, cut);
        boxes.splice(pick, 1, box.slice(0, cut), box.slice(cut));
      }
      for (const box of boxes) colors.push(mean(box));
      return colors;
    },
  };
}

// Nearest palette entry for a color, remembered for each cell it has answered.
export function matcher(colors) {
  const known = new Int16Array(32768).fill(-1);
  return (pixels, pos) => {
    const r = pixels[pos],
      g = pixels[pos + 1],
      b = pixels[pos + 2];
    const cell = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    if (known[cell] >= 0) return known[cell];
    let best = 0,
      distance = Infinity;
    for (let i = 0; i < colors.length; i++) {
      const [x, y, z] = colors[i];
      const d = (x - r) ** 2 + (y - g) ** 2 + (z - b) ** 2;
      if (d < distance) (distance = d), (best = i);
    }
    return (known[cell] = best);
  };
}

function bytes() {
  let data = new Uint8Array(1 << 16),
    length = 0;
  const room = (extra) => {
    if (length + extra <= data.length) return;
    const grown = new Uint8Array(Math.max(data.length * 2, length + extra));
    grown.set(data.subarray(0, length));
    data = grown;
  };
  return {
    push(...values) {
      room(values.length);
      for (const v of values) data[length++] = v;
    },
    word(value) {
      room(2);
      data[length++] = value & 255;
      data[length++] = value >> 8;
    },
    append(chunk) {
      room(chunk.length);
      data.set(chunk, length);
      length += chunk.length;
    },
    get length() {
      return length;
    },
    reset() {
      length = 0;
    },
    view: () => data.subarray(0, length),
    done: () => data.slice(0, length),
  };
}

// Variable-width LZW with 8-bit symbols, as GIF defines it.
const slots = 1 << 14;
const keys = new Int32Array(slots),
  codes = new Int16Array(slots),
  packed = bytes();
function compress(indices, out) {
  const clear = 256,
    end = 257;
  let next = end + 1,
    size = 9,
    hold = 0,
    bits = 0;
  packed.reset();
  const emit = (code) => {
    hold |= code << bits;
    bits += size;
    while (bits >= 8) {
      packed.push(hold & 255);
      hold >>>= 8;
      bits -= 8;
    }
  };
  keys.fill(-1);
  emit(clear);
  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const symbol = indices[i],
      key = (prefix << 8) | symbol;
    let slot = (Math.imul(key, 0x9e3779b1) >>> 18) & (slots - 1);
    while (keys[slot] !== -1 && keys[slot] !== key)
      slot = (slot + 1) & (slots - 1);
    if (keys[slot] === key) {
      prefix = codes[slot];
      continue;
    }
    emit(prefix);
    if (next === 4096) {
      emit(clear);
      keys.fill(-1);
      next = end + 1;
      size = 9;
    } else {
      if (next >= 1 << size) size++;
      keys[slot] = key;
      codes[slot] = next++;
    }
    prefix = symbol;
  }
  emit(prefix);
  emit(end);
  if (bits) packed.push(hold & 255);
  const data = packed.view();
  out.push(8);
  for (let i = 0; i < data.length; i += 255) {
    const block = data.subarray(i, i + 255);
    out.push(block.length);
    out.append(block);
  }
  out.push(0);
}

export function writer(width, height, colors, delay) {
  const out = bytes();
  out.push(0x47, 0x49, 0x46, 0x38, 0x39, 0x61);
  out.word(width);
  out.word(height);
  out.push(0xf7, 0, 0);
  const table = new Uint8Array(768);
  colors.forEach((c, i) => table.set(c, i * 3));
  out.append(table);
  // Loop forever.
  out.push(0x21, 0xff, 11);
  out.append(new TextEncoder().encode("NETSCAPE2.0"));
  out.push(3, 1, 0, 0, 0);
  return {
    transparent,
    // A frame is a rectangle laid over what is already showing. Transparent pixels leave it as it was.
    frame(x, y, w, h, indices, partial) {
      out.push(0x21, 0xf9, 4, partial ? 0x05 : 0x04);
      out.word(delay);
      out.push(transparent, 0, 0x2c);
      out.word(x);
      out.word(y);
      out.word(w);
      out.word(h);
      out.push(0);
      compress(indices, out);
    },
    finish() {
      out.push(0x3b);
      return out.done();
    },
  };
}
