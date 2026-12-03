import { createApp } from './app.js';
import { env } from './config/env.js';
import { startReminderJob } from './jobs/reminders.js';
import { supabaseAuthServices } from './modules/auth/auth.service.js';

const config = env();

const app = createApp({
  services: supabaseAuthServices,
  webOrigin: config.WEB_ORIGIN,
  // Behind a hosting proxy, set TRUST_PROXY=1 so rate limits use the real client IP.
  trustProxy: process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) : undefined,
});

app.listen(config.PORT, () => {
  console.log(`BizGuard API listening on http://localhost:${config.PORT}`);
  startReminderJob();
});
