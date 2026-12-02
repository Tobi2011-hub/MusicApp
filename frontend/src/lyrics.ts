export interface TimedLyricLine {
  time: number;
  text: string;
}

export function parseSyncedLyrics(value: string): TimedLyricLine[] {
  const lines: TimedLyricLine[] = [];

  for (const rawLine of value.split(/\r?\n/)) {
    const timestamps = [...rawLine.matchAll(/\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g)];
    if (timestamps.length === 0) continue;

    const text = rawLine.replace(/\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g, "").trim();
    for (const match of timestamps) {
      const minutes = Number(match[1]);
      const seconds = Number(match[2]);
      const fraction = Number((match[3] ?? "0").padEnd(3, "0")) / 1000;
      lines.push({ time: minutes * 60 + seconds + fraction, text });
    }
  }

  return lines.sort((left, right) => left.time - right.time);
}

export function activeLyricIndex(lines: TimedLyricLine[], seconds: number): number {
  let activeIndex = -1;
  for (let index = 0; index < lines.length && lines[index].time <= seconds; index += 1) {
    activeIndex = index;
  }
  return activeIndex;
}
