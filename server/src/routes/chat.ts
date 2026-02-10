import { Router, Request, Response } from 'express';
import { runStudioGraph } from '../graph/index.js';

export const chatRouter = Router();

interface ChatRequest {
  message: string;
  conversationId?: string;
}

// POST /api/chat - Main chat endpoint
chatRouter.post('/', async (req: Request<{}, {}, ChatRequest>, res: Response) => {
  try {
    const { message, conversationId } = req.body;

    if (!message || typeof message !== 'string') {
      res.status(400).json({ error: 'Message is required' });
      return;
    }

    console.log(`[Chat] Processing: "${message.substring(0, 50)}..."`);

    // Run the LangGraph
    const result = await runStudioGraph(
      message,
      'demo-user', // TODO: Get from auth
      conversationId
    );

    res.json({
      id: `msg-${Date.now()}`,
      role: 'assistant',
      content: result.response,
      agent: result.agent,
      timestamp: new Date().toISOString(),
      conversationId: conversationId || `conv-${Date.now()}`,
    });
  } catch (error) {
    console.error('[Chat] Error:', error);

    // Return mock response if graph fails (for demo)
    const mockResponse = getMockResponse(req.body.message);
    res.json({
      id: `msg-${Date.now()}`,
      role: 'assistant',
      content: mockResponse,
      agent: 'Simon',
      timestamp: new Date().toISOString(),
    });
  }
});

// POST /api/chat/stream - Streaming chat endpoint (SSE)
chatRouter.post('/stream', async (req: Request<{}, {}, ChatRequest>, res: Response) => {
  try {
    const { message, conversationId } = req.body;

    if (!message) {
      res.status(400).json({ error: 'Message is required' });
      return;
    }

    // Set up SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    // Run the graph
    const result = await runStudioGraph(message, 'demo-user', conversationId);

    // Simulate streaming by sending chunks
    const words = result.response.split(' ');
    for (let i = 0; i < words.length; i++) {
      const chunk = words[i] + (i < words.length - 1 ? ' ' : '');
      res.write(`data: ${JSON.stringify({ chunk, done: false })}\n\n`);
      await new Promise(resolve => setTimeout(resolve, 30)); // Simulate typing
    }

    // Send completion
    res.write(`data: ${JSON.stringify({
      done: true,
      agent: result.agent,
      id: `msg-${Date.now()}`,
    })}\n\n`);

    res.end();
  } catch (error) {
    console.error('[Chat Stream] Error:', error);
    res.write(`data: ${JSON.stringify({ error: 'Stream failed', done: true })}\n\n`);
    res.end();
  }
});

// Mock response fallback
function getMockResponse(input: string): string {
  const lowerInput = (input || '').toLowerCase();

  if (lowerInput.includes('revenue') || lowerInput.includes('money') || lowerInput.includes('income')) {
    return "I've analyzed your revenue data. Your MRR is $4,200, down 15% from last month. The main driver is increased churn at 8.5%. Your retention also dropped 10%, which often precedes revenue drops. I'd recommend focusing on content quality to reduce churn.";
  }

  if (lowerInput.includes('video') || lowerInput.includes('views') || lowerInput.includes('retention')) {
    return "Looking at your analytics, retention is at 42%, down from 52% last month. Views are stable, so the issue isn't discovery - it's keeping viewers engaged. Your latest video 'Q1 Recap' has 45,000 views but only 42% retention. Consider tightening your intros.";
  }

  if (lowerInput.includes('task') || lowerInput.includes('todo') || lowerInput.includes('schedule')) {
    return "You have 7 pending tasks with 3 overdue. Most urgent: 'Edit Q1 recap video' due tomorrow. You also have 3 overdue items including thumbnail designs and social posts. Want me to help prioritize or reschedule?";
  }

  if (lowerInput.includes('file') || lowerInput.includes('footage') || lowerInput.includes('find')) {
    return "I can help you find files. Your recent uploads include Q1_Recap_Final.mp4 and related assets. If you're looking for specific footage, tell me the project or date and I'll search your Drive.";
  }

  return "I understand. Let me coordinate with my specialist agents to help you with that. Could you tell me more about what specific aspect you'd like to focus on - revenue, content performance, tasks, or files?";
}
