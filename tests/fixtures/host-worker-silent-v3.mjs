import { workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
writeFileSync(path.join(workerData.root, 'started-worker'), 'started');
setTimeout(() => writeFileSync(path.join(workerData.root, 'late-worker-write'), 'must-not-run'), 2000);
setInterval(() => {}, 1000);
