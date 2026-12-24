import { type Result, type Files } from "./shell";
export function pack(states: Result[]) {
  return states.map(({ v, ...rest }, i) => {
    const old = states[i - 1]?.v.files;
    if (!old || i % 10 === 0) return { v, ...rest };
    const files: Files = {};
    for (const k of Object.keys(v.files))
      if (old[k] !== v.files[k]) files[k] = v.files[k];
    return {
      ...rest,
      v: { ...v, files },
      removed: Object.keys(old).filter((k) => !Object.hasOwn(v.files, k)),
    };
  });
}
export function unpack(states: (Result & { removed?: string[] })[]) {
  const list: Result[] = [];
  for (const s of states) {
    if (!s.removed) {
      list.push(s);
      continue;
    }
    const files = { ...list.at(-1)!.v.files, ...s.v.files };
    for (const k of s.removed) delete files[k];
    const restored = { ...s, v: { ...s.v, files } };
    delete restored.removed;
    list.push(restored);
  }
  return list;
}
