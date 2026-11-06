import { parentPort, workerData } from 'node:worker_threads';
if (workerData.config === 'error') throw new Error('private-worker-error');
if (workerData.config === 'exit') process.exit(0);
if (workerData.config === 'invalid') parentPort.postMessage({ status: 'complete' });
else if (workerData.config === 'secret') parentPort.postMessage({ unavailable: 'private-worker-error' });
