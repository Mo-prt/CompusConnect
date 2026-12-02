import worker from '../dist/server/index.js';
import {createVercelHandler} from '../server/vercel.mjs';

// Vercel Node.js Web Handler. The same application remains deployable as a Worker.
export default createVercelHandler(worker);
