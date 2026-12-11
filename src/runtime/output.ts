import type { ByteOutput } from "./engine.ts";

// One worker produces UTF-8 bytes and one host acknowledges them. Unsigned
// counter differences still give the occupied length after a counter wraps.
const CAPACITY = 16 * 1024;
const READ = 0;
const WRITE = 1;
const NOTIFIED = 2;
const HEADER = 3 * Int32Array.BYTES_PER_ELEMENT;

export function outputBuffer(): SharedArrayBuffer {
  return new SharedArrayBuffer(HEADER + CAPACITY);
}

export function outputWriter(buffer: SharedArrayBuffer, ready: () => void): ByteOutput {
  const control = new Int32Array(buffer, 0, 3);
  const bytes = new Uint8Array(buffer, HEADER);
  let written = 0;

  function flush() {
    if (written === Atomics.load(control, READ)) return;
    if (Atomics.exchange(control, NOTIFIED, 1) === 0) ready();
  }

  return {
    write(byte) {
      let read = Atomics.load(control, READ);
      while (((written - read) >>> 0) === CAPACITY) {
        flush();
        Atomics.wait(control, READ, read);
        read = Atomics.load(control, READ);
      }
      bytes[written & (CAPACITY - 1)] = byte;
      written = (written + 1) | 0;
      Atomics.store(control, WRITE, written);
    },
    flush,
  };
}

export function outputReader(buffer: SharedArrayBuffer) {
  const control = new Int32Array(buffer, 0, 3);
  const bytes = new Uint8Array(buffer, HEADER);
  const decoder = new TextDecoder();
  return (final = false): string => {
    Atomics.store(control, NOTIFIED, 0);
    const read = Atomics.load(control, READ);
    const written = Atomics.load(control, WRITE);
    const size = (written - read) >>> 0;
    const start = read & (CAPACITY - 1);
    const first = Math.min(size, CAPACITY - start);
    const copy = new Uint8Array(size);
    copy.set(bytes.subarray(start, start + first));
    copy.set(bytes.subarray(0, size - first), first);
    Atomics.store(control, READ, written);
    Atomics.notify(control, READ);
    return decoder.decode(copy, { stream: !final });
  };
}
