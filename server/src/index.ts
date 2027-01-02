// Start the HK-L account service: static app, sign-in and API on one origin.
import { loadConfig } from './config.ts';
import { createPool } from './db.ts';
import { createOidc } from './oidc.ts';
import { createApp } from './app.ts';

const config = loadConfig();
const db = createPool(config.DATABASE_URL);
const app = createApp(config, db, createOidc(config));
const host = new URL(config.HKL_ORIGIN).hostname.replace(/^\[|\]$/g, '');
const server = app.listen(config.HKL_PORT, host, () => console.log(`HK-L on ${config.HKL_ORIGIN}`));
const stop = () => server.close(() => db.end().then(() => process.exit(0)));
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
