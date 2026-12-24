import { execute } from "./shell";
self.onmessage = (e) => self.postMessage(execute(e.data.v, e.data.line));
