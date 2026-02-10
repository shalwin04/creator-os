import { AIMessage } from '@langchain/core/messages';
import { StudioStateType } from '../state.js';
import { mcpClient } from '../../mcp/index.js';

/**
 * Analyst Agent - Handles YouTube/social analytics via MCP
 *
 * Tools available:
 * - get_channel_stats: Channel overview
 * - get_video_analytics: Recent video performance
 * - get_retention_data: Watch time and retention metrics
 * - get_demographics: Audience demographics
 * - get_top_videos: Best performing content
 * - search_videos: Find specific videos
 */
export async function analystNode(state: StudioStateType): Promise<Partial<StudioStateType>> {
  const lastMessage = state.messages[state.messages.length - 1];
  const query = typeof lastMessage?.content === 'string' ? lastMessage.content.toLowerCase() : '';

  console.log('[Analyst Agent] Processing query:', query.substring(0, 50));

  let analyticsData: Record<string, unknown> = {};
  let summary = '';

  try {
    // Determine what data to fetch based on the query
    if (query.includes('retention') || query.includes('watch time') || query.includes('drop')) {
      // Get retention data
      const result = await mcpClient.getRetention('last_30_days');
      if (result.success) {
        analyticsData = result.data as Record<string, unknown>;
        const data = analyticsData as {
          averageRetention: number;
          previousPeriodRetention: number;
          changePercent: number;
          insight: string;
        };
        summary = `Retention is at ${data.averageRetention}%, ${data.changePercent > 0 ? 'up' : 'down'} from ${data.previousPeriodRetention}% last month. ${data.insight}`;
      }
    } else if (query.includes('subscriber') || query.includes('growth') || query.includes('channel')) {
      // Get channel stats
      const result = await mcpClient.getChannelStats();
      if (result.success) {
        analyticsData = result.data as Record<string, unknown>;
        const data = analyticsData as {
          subscribers: number;
          totalViews: number;
          videoCount: number;
        };
        summary = `Channel has ${data.subscribers?.toLocaleString()} subscribers, ${data.totalViews?.toLocaleString()} total views across ${data.videoCount} videos.`;
      }
    } else if (query.includes('demographic') || query.includes('audience') || query.includes('who')) {
      // Get demographics
      const result = await mcpClient.getDemographics();
      if (result.success) {
        analyticsData = result.data as Record<string, unknown>;
        const data = analyticsData as {
          primaryAudience: { age: string; gender: string; country: string };
          insight: string;
        };
        summary = `Primary audience: ${data.primaryAudience?.age} ${data.primaryAudience?.gender}s from ${data.primaryAudience?.country}. ${data.insight}`;
      }
    } else if (query.includes('top') || query.includes('best') || query.includes('performing')) {
      // Get top videos
      const result = await mcpClient.executeTool('youtube', 'get_top_videos', { sortBy: 'views', limit: 5 });
      if (result.success) {
        analyticsData = result.data as Record<string, unknown>;
        const data = analyticsData as { videos: Array<{ title: string; views: number }> };
        const topVideo = data.videos?.[0];
        summary = topVideo
          ? `Top video: "${topVideo.title}" with ${topVideo.views?.toLocaleString()} views. Analyzing what makes it successful could inform future content.`
          : 'Unable to retrieve top videos.';
      }
    } else {
      // General overview - get multiple data points
      const [channelResult, retentionResult, analyticsResult] = await Promise.all([
        mcpClient.getChannelStats(),
        mcpClient.getRetention(),
        mcpClient.getVideoAnalytics(5),
      ]);

      analyticsData = {
        channel: channelResult.success ? channelResult.data : null,
        retention: retentionResult.success ? retentionResult.data : null,
        recentVideos: analyticsResult.success ? analyticsResult.data : null,
      };

      const channel = channelResult.data as { subscribers: number } | null;
      const retention = retentionResult.data as { averageRetention: number; changePercent: number } | null;

      summary = `Channel overview: ${channel?.subscribers?.toLocaleString() || 'N/A'} subscribers. Average retention: ${retention?.averageRetention || 'N/A'}% (${retention?.changePercent && retention.changePercent > 0 ? '+' : ''}${retention?.changePercent || 0}% from last month).`;
    }
  } catch (error) {
    console.error('[Analyst Agent] MCP error:', error);
    summary = 'Unable to fetch analytics data. Please try again.';
  }

  return {
    context: {
      ...state.context,
      analytics: analyticsData,
      analysisSummary: summary,
    },
    nextStep: 'synthesizer',
    messages: [new AIMessage({
      content: `[Analyst] ${summary}`,
      additional_kwargs: { agent: 'Analyst' },
    })],
  };
}
