import express from 'express';
import { createApiRouter } from '../src/server/routes.ts';

const app = express();
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Vercel rewrites every /api/* request here and supplies its original route in ?route=.
app.use((req, _res, next) => {
  const route = typeof req.query.route === 'string' ? req.query.route : '';
  if (route) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(req.query)) {
      if (key === 'route' || value === undefined) continue;
      if (Array.isArray(value)) value.forEach((entry) => query.append(key, String(entry)));
      else query.set(key, String(value));
    }
    req.url = `/${route.replace(/^\/+/, '')}${query.size ? `?${query.toString()}` : ''}`;
  }
  next();
});

app.use(createApiRouter());

export default app;
