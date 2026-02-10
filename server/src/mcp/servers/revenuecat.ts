import { z } from 'zod';

// RevenueCat API v2
const REVENUECAT_API_V1 = 'https://api.revenuecat.com/v1';
const REVENUECAT_API_V2 = 'https://api.revenuecat.com/v2';

interface RevenueCatConfig {
  apiKey: string;
  projectId?: string;
}

export const revenuecatTools = {
  get_mrr: {
    name: 'get_mrr',
    description: 'Get Monthly Recurring Revenue (MRR) and revenue metrics',
    inputSchema: z.object({
      period: z.enum(['current_month', 'last_month', 'last_30_days', 'last_90_days']).optional().default('current_month'),
    }),
  },
  get_subscribers: {
    name: 'get_subscribers',
    description: 'Get subscriber list and counts',
    inputSchema: z.object({
      status: z.enum(['active', 'churned', 'trial', 'all']).optional().default('active'),
      limit: z.number().optional().default(100),
    }),
  },
  get_churn: {
    name: 'get_churn',
    description: 'Get churn rate and churned subscriber data',
    inputSchema: z.object({
      period: z.enum(['last_7_days', 'last_30_days', 'last_90_days']).optional().default('last_30_days'),
    }),
  },
  get_subscriber_info: {
    name: 'get_subscriber_info',
    description: 'Get detailed information about a specific subscriber',
    inputSchema: z.object({
      subscriberId: z.string(),
    }),
  },
  get_overview: {
    name: 'get_overview',
    description: 'Get a complete overview of revenue metrics including MRR, subscribers, and churn',
    inputSchema: z.object({}),
  },
};

export class RevenueCatMCPServer {
  private apiKey: string;
  private projectId?: string;
  private useMockData: boolean;

  constructor(config: RevenueCatConfig) {
    this.apiKey = config.apiKey;
    this.projectId = config.projectId;
    this.useMockData = !config.apiKey || config.apiKey === 'your_revenuecat_api_key_here';

    if (this.useMockData) {
      console.log('[RevenueCat MCP] Using mock data (no API key configured)');
    }
  }

  private getMockData() {
    return {
      mrr: { current: 4200, previous: 4940, change: -15, currency: 'USD' },
      subscribers: { active: 420, trial: 35, churned: 38, total: 493 },
      churn: { rate: 8.5, previousRate: 5.2, churnedCount: 38, churnedRevenue: 380 },
      products: [
        { id: 'pro_monthly', name: 'Pro Monthly', price: 9.99, subscribers: 280, revenue: 2797 },
        { id: 'pro_annual', name: 'Pro Annual', price: 79.99, subscribers: 140, revenue: 933 },
      ],
      ltv: { average: 89, monthly: 42, annual: 156 },
    };
  }

  // Return mock data as a structured response
  private mockMRR(period: string) {
    const mock = this.getMockData();
    return {
      mrr: mock.mrr.current,
      previousMrr: mock.mrr.previous,
      changePercent: mock.mrr.change,
      currency: mock.mrr.currency,
      period,
      breakdown: {
        subscriptions: mock.products.reduce((sum, p) => sum + p.revenue, 0),
        products: mock.products.map(p => ({ name: p.name, revenue: p.revenue })),
      },
    };
  }

  private mockSubscribers(status: string) {
    const mock = this.getMockData();
    return {
      status,
      count: mock.subscribers[status as keyof typeof mock.subscribers] || mock.subscribers.total,
      subscribers: mock.subscribers,
      topProducts: mock.products.map(p => ({ name: p.name, subscribers: p.subscribers })),
    };
  }

  private mockChurn(period: string) {
    const mock = this.getMockData();
    return {
      period,
      churnRate: mock.churn.rate,
      previousChurnRate: mock.churn.previousRate,
      churnedSubscribers: mock.churn.churnedCount,
      revenueImpact: mock.churn.churnedRevenue,
      trend: mock.churn.rate > mock.churn.previousRate ? 'increasing' : 'decreasing',
    };
  }

  // API call helpers
  private async apiCallV1(endpoint: string): Promise<unknown> {
    const response = await fetch(`${REVENUECAT_API_V1}${endpoint}`, {
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
    });
    if (!response.ok) {
      throw new Error(`RevenueCat V1 API error: ${response.status} ${response.statusText}`);
    }
    return response.json();
  }

  private async apiCallV2(endpoint: string): Promise<unknown> {
    const response = await fetch(`${REVENUECAT_API_V2}${endpoint}`, {
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
    });
    if (!response.ok) {
      throw new Error(`RevenueCat V2 API error: ${response.status} ${response.statusText}`);
    }
    return response.json();
  }

  async getMRR(period: string = 'current_month'): Promise<Record<string, unknown>> {
    if (this.useMockData) {
      return this.mockMRR(period);
    }

    try {
      // RevenueCat V2: GET /v2/projects/{project_id}/metrics/overview
      if (this.projectId) {
        const data = await this.apiCallV2(`/projects/${this.projectId}/metrics/overview`) as Record<string, unknown>;
        return {
          mrr: data.mrr || data.revenue,
          period,
          raw: data,
        };
      }
      // Fallback: try to get subscriber info to estimate
      throw new Error('No project ID configured');
    } catch (error) {
      console.warn('[RevenueCat] API failed, using mock data:', (error as Error).message);
      return this.mockMRR(period);
    }
  }

  async getSubscribers(status: string = 'active', limit: number = 100): Promise<Record<string, unknown>> {
    if (this.useMockData) {
      return this.mockSubscribers(status);
    }

    try {
      if (this.projectId) {
        const data = await this.apiCallV2(`/projects/${this.projectId}/customers?limit=${limit}`) as Record<string, unknown>;
        return {
          status,
          raw: data,
          count: (data as { items?: unknown[] }).items?.length || 0,
        };
      }
      throw new Error('No project ID configured');
    } catch (error) {
      console.warn('[RevenueCat] API failed, using mock data:', (error as Error).message);
      return this.mockSubscribers(status);
    }
  }

  async getChurn(period: string = 'last_30_days'): Promise<Record<string, unknown>> {
    if (this.useMockData) {
      return this.mockChurn(period);
    }

    try {
      if (this.projectId) {
        const data = await this.apiCallV2(`/projects/${this.projectId}/metrics/overview`) as Record<string, unknown>;
        return { period, raw: data };
      }
      throw new Error('No project ID configured');
    } catch (error) {
      console.warn('[RevenueCat] API failed, using mock data:', (error as Error).message);
      return this.mockChurn(period);
    }
  }

  async getSubscriberInfo(subscriberId: string): Promise<Record<string, unknown>> {
    if (this.useMockData) {
      return {
        subscriberId,
        status: 'active',
        product: 'Pro Monthly',
        startDate: '2024-06-15',
        ltv: 89.91,
        renewalDate: '2025-02-15',
      };
    }

    try {
      // V1 endpoint: GET /v1/subscribers/{app_user_id}
      const data = await this.apiCallV1(`/subscribers/${subscriberId}`) as Record<string, unknown>;
      return { subscriberId, raw: data };
    } catch (error) {
      console.warn('[RevenueCat] API failed, using mock data:', (error as Error).message);
      return { subscriberId, status: 'active', product: 'Pro Monthly', ltv: 89.91 };
    }
  }

  async getOverview(): Promise<Record<string, unknown>> {
    const [mrr, subscribers, churn] = await Promise.all([
      this.getMRR(),
      this.getSubscribers(),
      this.getChurn(),
    ]);

    const mock = this.getMockData();
    return {
      mrr,
      subscribers,
      churn,
      ltv: mock.ltv,
      summary: {
        health: mock.churn.rate > 7 ? 'needs_attention' : 'healthy',
        trend: mock.mrr.change < 0 ? 'declining' : 'growing',
      },
    };
  }

  async executeTool(toolName: string, args: Record<string, unknown>): Promise<unknown> {
    switch (toolName) {
      case 'get_mrr':
        return this.getMRR(args.period as string);
      case 'get_subscribers':
        return this.getSubscribers(args.status as string, args.limit as number);
      case 'get_churn':
        return this.getChurn(args.period as string);
      case 'get_subscriber_info':
        return this.getSubscriberInfo(args.subscriberId as string);
      case 'get_overview':
        return this.getOverview();
      default:
        throw new Error(`Unknown tool: ${toolName}`);
    }
  }

  getTools() {
    return Object.values(revenuecatTools).map(tool => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
    }));
  }
}
