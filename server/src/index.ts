import 'dotenv/config'; // Must be first - loads env vars before anything else
import express from 'express';
import cors from 'cors';

import { mcpClient } from './mcp/index.js';
import { chatRouter } from './routes/chat.js';
import { briefingRouter } from './routes/briefing.js';
import { authRouter } from './routes/auth.js';

// Initialize MCP servers (env vars are loaded by dotenv/config import)
mcpClient.initialize();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Request logging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
  next();
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'studio-ai-server',
    timestamp: new Date().toISOString()
  });
});

// Routes
app.use('/api/chat', chatRouter);
app.use('/api/briefing', briefingRouter);
app.use('/auth', authRouter);

// Error handling
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error:', err.message);
  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Start server
app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════╗
║           Studio.ai Server                ║
║                                           ║
║   Running on http://localhost:${PORT}        ║
║   Environment: ${process.env.NODE_ENV || 'development'}            ║
╚═══════════════════════════════════════════╝
  `);
});

export default app;
