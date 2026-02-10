import { Router, Request, Response } from 'express';

export const briefingRouter = Router();

// Mock briefing data
const generateBriefingData = () => ({
  cards: [
    {
      id: '1',
      type: 'revenue',
      title: 'Monthly Revenue',
      value: '$4,200',
      change: -15,
      description: 'MRR dropped due to increased churn (8.5%)',
      agent: 'Manager',
    },
    {
      id: '2',
      type: 'analytics',
      title: 'Video Retention',
      value: '42%',
      change: -10,
      description: 'Down from 52% last month - content engagement needs attention',
      agent: 'Analyst',
    },
    {
      id: '3',
      type: 'task',
      title: 'Pending Tasks',
      value: '7',
      change: 0,
      description: '3 overdue, 1 in progress, 3 upcoming this week',
      agent: 'Producer',
    },
  ],
  tip: "Your retention dropped before your revenue did. This is a leading indicator - focus on improving content hooks and pacing this week to prevent further subscriber loss.",
  updatedAt: new Date().toISOString(),
});

// GET /api/briefing - Get daily briefing cards
briefingRouter.get('/', async (req: Request, res: Response) => {
  try {
    // TODO: Replace with actual data aggregation from agents
    const briefingData = generateBriefingData();

    res.json(briefingData);
  } catch (error) {
    console.error('[Briefing] Error:', error);
    res.status(500).json({ error: 'Failed to generate briefing' });
  }
});

// GET /api/briefing/refresh - Force refresh briefing data
briefingRouter.get('/refresh', async (req: Request, res: Response) => {
  try {
    // TODO: Trigger fresh data pull from all agents
    const briefingData = generateBriefingData();

    res.json({
      ...briefingData,
      refreshed: true,
    });
  } catch (error) {
    console.error('[Briefing Refresh] Error:', error);
    res.status(500).json({ error: 'Failed to refresh briefing' });
  }
});

// GET /api/briefing/card/:type - Get specific card data
briefingRouter.get('/card/:type', async (req: Request, res: Response) => {
  try {
    const type = req.params.type as string;
    const validTypes = ['revenue', 'analytics', 'task', 'general'];

    if (!validTypes.includes(type)) {
      res.status(400).json({ error: 'Invalid card type' });
      return;
    }

    const briefingData = generateBriefingData();
    const card = briefingData.cards.find(c => c.type === type);

    if (!card) {
      res.status(404).json({ error: 'Card not found' });
      return;
    }

    res.json(card);
  } catch (error) {
    console.error('[Briefing Card] Error:', error);
    res.status(500).json({ error: 'Failed to get card' });
  }
});
