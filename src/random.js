const RANGE = 2 ** 32;

// A fresh buffer per round; also used for the many small animation choices.
export function secureRandom(source = globalThis.crypto) {
  const words = new Uint32Array(64);
  let cursor = words.length;
  return () => {
    if (cursor === words.length) {
      source.getRandomValues(words);
      cursor = 0;
    }
    return words[cursor++] / RANGE;
  };
}

// Equal-width buckets. Discard the incomplete bucket at the end rather than
// giving the remainder to some entries when count doesn't divide 2^32.
export function randomIndex(random, count) {
  const width = Math.floor(RANGE / count);
  let word;
  do {
    word = Math.floor(random() * RANGE);
  } while (word >= width * count);
  return Math.floor(word / width);
}
