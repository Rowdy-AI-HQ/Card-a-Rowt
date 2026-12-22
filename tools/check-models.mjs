import {ROWDY_MODELS,DEFAULT_MODEL} from '../src/models.mjs';console.log(ROWDY_MODELS.map(m=>m.id).join(', '));console.log('default',DEFAULT_MODEL);if(DEFAULT_MODEL!=='rowdy-3.0')process.exit(1);
