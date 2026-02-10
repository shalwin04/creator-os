import { AIMessage } from '@langchain/core/messages';
import { StudioStateType } from '../state.js';
import { mcpClient } from '../../mcp/index.js';

/**
 * Manager Agent - Handles revenue/subscription data via MCP (RevenueCat)
 *
 * Tools available:
 * - get_mrr: Monthly recurring revenue
 * - get_subscribers: Subscriber counts and lists
 * - get_churn: Churn rate and analysis
 * - get_subscriber_info: Individual subscriber details
 * - get_overview: Complete revenue overview
 */
export async function managerNode(state: StudioStateType): Promise<Partial<StudioStateType>> {
  const lastMessage = state.messages[state.messages.length - 1];
  const query = typeof lastMessage?.content === 'string' ? lastMessage.content.toLowerCase() : '';

  console.log('[Manager Agent] Processing query:', query.substring(0, 50));

  let revenueData: Record<string, unknown> = {};
  let summary = '';

  try {
    if (query.includes('churn') || query.includes('cancel') || query.includes('leaving')) {
      // Get churn data
      const result = await mcpClient.getChurn('last_30_days');
      if (result.success) {
        revenueData = result.data as Record<string, unknown>;
        const data = revenueData as {
          churnRate: number;
          previousChurnRate: number;
          churnedSubscribers: number;
          revenueImpact: number;
          trend: string;
        };
        summary = `Churn rate is ${data.churnRate}%, ${data.trend === 'increasing' ? 'up' : 'down'} from ${data.previousChurnRate}%. Lost ${data.churnedSubscribers} subscribers (~$${data.revenueImpact} revenue impact).`;
      }
    } else if (query.includes('subscriber') || query.includes('customer') || query.includes('user')) {
      // Get subscriber data
      const result = await mcpClient.getSubscribers('active');
      if (result.success) {
        revenueData = result.data as Record<string, unknown>;
        const data = revenueData as {
          count: number;
          subscribers: { active: number; trial: number; churned: number };
          topProducts: Array<{ name: string; subscribers: number }>;
        };
        summary = `${data.count} active subscribers. ${data.subscribers?.trial || 0} on trial. Top product: ${data.topProducts?.[0]?.name} with ${data.topProducts?.[0]?.subscribers} subscribers.`;
      }
    } else if (query.includes('mrr') || query.includes('revenue') || query.includes('income') || query.includes('money') || query.includes('earning')) {
      // Get MRR data
      const result = await mcpClient.getRevenue('current_month');
      if (result.success) {
        revenueData = result.data as Record<string, unknown>;
        const data = revenueData as {
          mrr: number;
          previousMrr: number;
          changePercent: number;
          breakdown: { subscriptions: number; products: Array<{ name: string; revenue: number }> };
        };
        summary = `MRR is $${data.mrr?.toLocaleString()}, ${data.changePercent > 0 ? 'up' : 'down'} ${Math.abs(data.changePercent)}% from $${data.previousMrr?.toLocaleString()} last month.`;

        if (data.breakdown?.products) {
          const topProduct = data.breakdown.products[0];
          summary += ` Top revenue source: ${topProduct?.name} ($${topProduct?.revenue?.toLocaleString()}).`;
        }
      }
    } else if (query.includes('ltv') || query.includes('lifetime') || query.includes('value')) {
      // Get overview for LTV data
      const result = await mcpClient.getRevenueOverview();
      if (result.success) {
        revenueData = result.data as Record<string, unknown>;
        const data = revenueData as {
          ltv: { average: number; monthly: number; annual: number };
        };
        summary = `Average LTV: $${data.ltv?.average}. Monthly subscribers: $${data.ltv?.monthly} LTV. Annual subscribers: $${data.ltv?.annual} LTV.`;
      }
    } else {
      // General overview
      const result = await mcpClient.getRevenueOverview();
      if (result.success) {
        revenueData = result.data as Record<string, unknown>;
        const data = revenueData as {
          mrr: { mrr: number; changePercent: number };
          subscribers: { count: number };
          churn: { churnRate: number };
          summary: { health: string; trend: string };
        };

        const health = data.summary?.health === 'needs_attention' ? 'needs attention' : 'healthy';
        summary = `Revenue overview: $${data.mrr?.mrr?.toLocaleString()} MRR (${data.mrr?.changePercent > 0 ? '+' : ''}${data.mrr?.changePercent}%), ${data.subscribers?.count} subscribers, ${data.churn?.churnRate}% churn. Status: ${health}.`;
      }
    }
  } catch (error) {
    console.error('[Manager Agent] MCP error:', error);
    summary = 'Unable to fetch revenue data. Please try again.';
  }

  return {
    context: {
      ...state.context,
      revenue: revenueData,
      revenueSummary: summary,
    },
    nextStep: 'synthesizer',
    messages: [new AIMessage({
      content: `[Manager] ${summary}`,
      additional_kwargs: { agent: 'Manager' },
    })],
  };
}
