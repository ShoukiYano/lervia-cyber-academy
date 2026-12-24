import { build, type Input } from "./events";
self.onmessage = ({ data }: { data: { input: Input; id: string } }) =>
  self.postMessage(build(data.input, data.id));
