export function matches(pattern: string, name: string) {
  if (name.startsWith(".") && !pattern.startsWith(".")) return false;
  let i = 0,
    j = 0,
    wild = -1,
    mark = 0;
  while (j < name.length) {
    if (pattern[i] === "*") {
      wild = i++;
      mark = j;
    } else if (pattern[i] === "?" || pattern[i] === name[j]) {
      i++;
      j++;
    } else if (wild !== -1) {
      i = wild + 1;
      j = ++mark;
    } else return false;
  }
  while (pattern[i] === "*") i++;
  return i === pattern.length;
}
