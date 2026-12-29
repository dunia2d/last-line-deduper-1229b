# Last-Line Deduper

![make.fun](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133.svg)

Entry for the make.fun bounty
[u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133):
keep one copy of every different line of a text file — the copy at the
line's last occurrence — in the order of those last occurrences, as
fast as possible in Node.js 22.

## How it works

`main.ts` uses only Node's built-in modules and starts no other
process. It reads the single `<id>.in` file from `/input` (or
`$MAKEFUN_INPUT_DIR` under the local grader's process driver) and
writes `/output/<id>.out` (or `$MAKEFUN_OUTPUT_DIR`).

The input is handled as raw bytes, never decoded or split into
strings, so lines are compared byte-exactly: lines differing only in
a trailing blank or tab, in capitals, in a leading zero, or in how an
accented letter is composed are different lines, and only LF ends a
line (U+2028, U+2029, U+0085, vertical tab and form feed are ordinary
characters).

The buffer is walked once from the end. The first time a line is met
on that backward walk is its last occurrence, so that copy is kept
and every earlier copy is dropped. Kept lines are compacted in place
into the tail of the buffer, which leaves them in the order of their
last occurrences, ready to write as one slice — no per-line
allocation.

Seen lines live in an open-addressing hash table of `(start + 1,
length)` pairs pointing at each kept line's place in the tail. The
FNV-style hash is accumulated during the backward walk itself (bytes
in reverse order; equal lines still hash equally), so no byte is read
twice for hashing. A probe hit is believed only after every byte of
the two lines compares equal, so different lines that collide under
usual 32-bit hashes, or agree in length and at both ends, stay
distinct. The table is sized from the input length and grows by
rehashing from the kept tail if an input holds unexpectedly many
distinct short lines.

## Licence

MIT — see [LICENSE](LICENSE).
