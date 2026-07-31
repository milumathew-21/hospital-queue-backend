import { EventEmitter } from 'events';

class QueueEventEmitter extends EventEmitter {}

export const queueEmitter = new QueueEventEmitter();
export default queueEmitter;
