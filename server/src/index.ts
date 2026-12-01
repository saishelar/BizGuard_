import { createApp } from './app.js';
import { env } from './config/env.js';
import { registerOrganization, resolveSupabaseAuth } from './modules/auth/auth.service.js';

const config = env();

const app = createApp({
  resolveAuth: resolveSupabaseAuth,
  registerOrganization,
  webOrigin: config.WEB_ORIGIN,
});

app.listen(config.PORT, () => {
  console.log(`BizGuard API listening on http://localhost:${config.PORT}`);
});
