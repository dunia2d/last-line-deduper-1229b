// Last-Line Deduper (Node 22, built-in modules only).
//
// Keep exactly one copy of every distinct line: the copy at its LAST
// occurrence, with kept lines in the order of those last occurrences.
// Lines are compared byte-exactly (no trimming, no case folding, no
// Unicode normalization) and a line ends only at LF.
//
// Method: read the whole input as raw bytes and walk it once from the
// end. The first time a line is met on this backward walk is its last
// occurrence, so that copy is kept; every earlier copy is a duplicate
// and is dropped. Kept lines are compacted in place into the tail of
// the same buffer, which leaves them in forward order of their last
// occurrences, ready to write as a single slice. No decoding, no
// string splitting, no per-line allocation.
//
// Seen lines live in an open-addressing hash table of (start + 1,
// length) pairs pointing at each kept line's place in the tail (later
// copies never overwrite the tail, so those pointers stay valid). The
// hash is accumulated during the backward walk itself, byte by byte in
// reverse order; equal lines still hash equally, and no byte is read
// twice for hashing. A probe hit is believed only after every byte of
// the two lines compares equal, so lines that merely collide under a
// 32-bit hash, or differ only in a trailing blank, in capitals, in a
// leading zero, or in how an accent is composed, stay distinct.
const fs = require("node:fs");

function solve(buf: any): any {
  const n = buf.length;
  if (n === 0) return buf;

  // Size the table for the expected number of distinct lines: inputs
  // here average a handful of bytes per line, so n/4 slots keeps the
  // load factor low without wasting time zeroing a huge table. The
  // table still grows (rehashing from the kept tail) if an input turns
  // out to hold far more distinct short lines than expected.
  let cap = 1024;
  while (cap * 4 < n) cap <<= 1;
  let mask = cap - 1;
  let table = new Int32Array(cap * 2); // start + 1 (0 = empty), length
  let used = 0;

  let write = n; // kept lines occupy buf[write..n)
  let lineEnd = n - 1; // index of the LF ending the current line
  let h = 2166136261 | 0; // FNV offset basis, accumulated in reverse

  for (let i = n - 2; i >= -1; i--) {
    const b = i >= 0 ? buf[i] : 10; // a virtual LF before the first line
    if (b !== 10) {
      h = Math.imul(h ^ b, 16777619); // FNV prime
      continue;
    }
    // The line is buf[start..lineEnd), of length len (LF excluded).
    const start = i + 1;
    const len = lineEnd - start;

    // Mix the length in and avalanche the high bits down, so short
    // lines that share a suffix still spread across the table.
    let x = h ^ Math.imul(len + 1, 2654435761);
    x ^= x >>> 16;
    let slot = (x & mask) * 2;

    let dup = false;
    for (;;) {
      const stored = table[slot];
      if (stored === 0) break; // empty slot: first sighting from the end
      if (table[slot + 1] === len) {
        const s = stored - 1;
        // Compare from the last byte backwards: lines that share a
        // long common beginning (identifiers with one prefix, log
        // lines with one timestamp shape) then differ early in the
        // comparison instead of after a full common-prefix scan.
        let j = len - 1;
        while (j >= 0 && buf[s + j] === buf[start + j]) j--;
        if (j < 0) {
          dup = true;
          break;
        }
      }
      slot = (slot + 2) & (mask * 2 + 1); // linear probe, wrapping
    }

    if (!dup) {
      write -= len + 1;
      // Skip the copy when nothing dropped yet separates this line
      // from the kept tail: it is already exactly in place (the whole
      // suffix of an all-distinct input, and the last line always).
      if (write !== start) buf.copyWithin(write, start, lineEnd + 1);
      table[slot] = write + 1;
      table[slot + 1] = len;
      used++;
      if (used * 10 > cap * 7) {
        // Grow and rehash from the kept lines in the tail.
        const old = table;
        cap <<= 1;
        mask = cap - 1;
        table = new Int32Array(cap * 2);
        for (let k = 0; k < old.length; k += 2) {
          const stored = old[k];
          if (stored === 0) continue;
          const s = stored - 1;
          const l = old[k + 1];
          let hh = 2166136261 | 0;
          for (let j = s + l - 1; j >= s; j--) {
            hh = Math.imul(hh ^ buf[j], 16777619);
          }
          let y = hh ^ Math.imul(l + 1, 2654435761);
          y ^= y >>> 16;
          let sl = (y & mask) * 2;
          while (table[sl] !== 0) sl = (sl + 2) & (mask * 2 + 1);
          table[sl] = stored;
          table[sl + 1] = l;
        }
      }
    }

    lineEnd = i;
    h = 2166136261 | 0;
  }
  return buf.subarray(write, n);
}

// The grader mounts one <id>.in file in /input and expects
// /output/<id>.out with the same id; the id changes per test, so list
// the directory to find it. grade-local's process driver instead hands
// the directories over as MAKEFUN_INPUT_DIR / MAKEFUN_OUTPUT_DIR.
const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
let name: string | null = null;
try {
  const names = fs.readdirSync(inDir);
  for (let i = 0; i < names.length; i++) {
    if (names[i].endsWith(".in")) {
      name = names[i];
      break;
    }
  }
} catch (e) {
  name = null;
}
if (name !== null) {
  const out = solve(fs.readFileSync(inDir + "/" + name));
  try {
    fs.writeFileSync(outDir + "/" + name.slice(0, -3) + ".out", out);
  } catch (e) {
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(outDir + "/" + name.slice(0, -3) + ".out", out);
  }
} else {
  process.stdout.write(solve(fs.readFileSync(0)));
}
