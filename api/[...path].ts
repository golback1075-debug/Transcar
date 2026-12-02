import express from 'express';
import { createApiRouter } from '../src/server/routes.ts';

// Vercel serverless entry point for the existing TRANSCAR API.
// The Express router already owns authentication, database initialization and API routes.
const app = express();

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/api', createApiRouter());

export default app;
