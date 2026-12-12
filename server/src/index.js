import { config } from './config.js';
import { buildApp } from './app.js';

const app = buildApp(config);
app.listen({ port: config.port, host: config.host }).catch((err) => {
  app.log.error(err);
  process.exit(1);
});
