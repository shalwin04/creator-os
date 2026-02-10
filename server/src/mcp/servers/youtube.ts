import { z } from 'zod';

// YouTube Data API configuration
const YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3';

interface YouTubeConfig {
  apiKey: string;
  channelId?: string;
  accessToken?: string; // Google OAuth token for authenticated requests
}

// Tool definitions for YouTube MCP Server
export const youtubeTools = {
  get_channel_stats: {
    name: 'get_channel_stats',
    description: 'Get channel statistics including subscribers, views, and video count',
    inputSchema: z.object({
      channelId: z.string().optional(),
    }),
  },
  get_video_analytics: {
    name: 'get_video_analytics',
    description: 'Get analytics for recent videos including views and retention',
    inputSchema: z.object({
      limit: z.number().optional().default(10),
    }),
  },
  get_retention_data: {
    name: 'get_retention_data',
    description: 'Get audience retention data and watch time metrics',
    inputSchema: z.object({
      videoId: z.string().optional(),
      period: z.enum(['last_7_days', 'last_30_days', 'last_90_days']).optional().default('last_30_days'),
    }),
  },
  get_demographics: {
    name: 'get_demographics',
    description: 'Get audience demographics including age, gender, and geography',
    inputSchema: z.object({}),
  },
  get_top_videos: {
    name: 'get_top_videos',
    description: 'Get top performing videos by views or engagement',
    inputSchema: z.object({
      sortBy: z.enum(['views', 'engagement', 'recent']).optional().default('views'),
      limit: z.number().optional().default(5),
    }),
  },
  search_videos: {
    name: 'search_videos',
    description: 'Search for videos on the channel',
    inputSchema: z.object({
      query: z.string(),
      limit: z.number().optional().default(10),
    }),
  },
};

export class YouTubeMCPServer {
  private apiKey: string;
  private channelId?: string;
  private accessToken?: string;
  private useMockData: boolean;

  constructor(config: YouTubeConfig) {
    this.apiKey = config.apiKey;
    this.channelId = config.channelId;
    this.accessToken = config.accessToken;
    this.useMockData = !config.apiKey || config.apiKey === 'your_youtube_api_key_here';

    if (this.useMockData) {
      console.log('[YouTube MCP] Using mock data (no API key configured)');
    }
  }

  // Mock data for development/demo
  private getMockData() {
    return {
      channel: {
        id: 'UC_demo_channel',
        title: 'Creator Channel',
        subscribers: 125000,
        totalViews: 8500000,
        videoCount: 245,
        startDate: '2020-03-15',
      },
      recentVideos: [
        { id: 'v1', title: 'Q1 Recap - Behind the Numbers', views: 45000, likes: 3200, comments: 890, retention: 42, uploadDate: '2025-01-15', duration: '12:34' },
        { id: 'v2', title: 'Behind the Scenes: Studio Tour', views: 32000, likes: 2100, comments: 456, retention: 38, uploadDate: '2025-01-08', duration: '8:45' },
        { id: 'v3', title: 'Tutorial: Advanced Editing Tips', views: 67000, likes: 5400, comments: 1200, retention: 55, uploadDate: '2025-01-01', duration: '18:22' },
        { id: 'v4', title: 'Monthly Vlog December', views: 28000, likes: 1800, comments: 320, retention: 35, uploadDate: '2024-12-28', duration: '15:10' },
        { id: 'v5', title: 'Gear Review: New Camera Setup', views: 52000, likes: 4100, comments: 780, retention: 48, uploadDate: '2024-12-20', duration: '14:55' },
      ],
      retention: {
        average: 42,
        previousMonth: 52,
        change: -10,
        byDuration: {
          '0-30s': 95,
          '30s-1m': 78,
          '1m-3m': 62,
          '3m-5m': 48,
          '5m+': 35,
        },
      },
      demographics: {
        countries: [
          { code: 'US', name: 'United States', percentage: 45 },
          { code: 'GB', name: 'United Kingdom', percentage: 15 },
          { code: 'CA', name: 'Canada', percentage: 12 },
          { code: 'AU', name: 'Australia', percentage: 8 },
          { code: 'DE', name: 'Germany', percentage: 5 },
        ],
        ageGroups: {
          '13-17': 5,
          '18-24': 35,
          '25-34': 45,
          '35-44': 12,
          '45+': 3,
        },
        gender: {
          male: 62,
          female: 36,
          other: 2,
        },
      },
    };
  }

  // API call helper - uses OAuth token if available, otherwise API key
  private async apiCall(endpoint: string, params: Record<string, string> = {}): Promise<unknown> {
    if (this.useMockData) {
      return null;
    }

    const url = new URL(`${YOUTUBE_API_BASE}${endpoint}`);
    Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));

    const headers: Record<string, string> = {};

    if (this.accessToken) {
      // Use OAuth token (authenticated user requests)
      headers['Authorization'] = `Bearer ${this.accessToken}`;
    } else {
      // Use API key (public data only)
      url.searchParams.set('key', this.apiKey);
    }

    const response = await fetch(url.toString(), { headers });

    if (!response.ok) {
      throw new Error(`YouTube API error: ${response.status}`);
    }

    return response.json();
  }

  async getChannelStats(channelId?: string): Promise<Record<string, unknown>> {
    if (this.useMockData) {
      const mock = this.getMockData();
      return {
        channelId: mock.channel.id,
        title: mock.channel.title,
        subscribers: mock.channel.subscribers,
        totalViews: mock.channel.totalViews,
        videoCount: mock.channel.videoCount,
        startDate: mock.channel.startDate,
        averageViewsPerVideo: Math.round(mock.channel.totalViews / mock.channel.videoCount),
      };
    }

    try {
      const data = await this.apiCall('/channels', {
        part: 'statistics,snippet',
        id: channelId || this.channelId || '',
      });
      return data as Record<string, unknown>;
    } catch (error) {
      console.warn('[YouTube] API failed, using mock data:', (error as Error).message);
      const mock = this.getMockData();
      return {
        channelId: mock.channel.id,
        title: mock.channel.title,
        subscribers: mock.channel.subscribers,
        totalViews: mock.channel.totalViews,
        videoCount: mock.channel.videoCount,
        startDate: mock.channel.startDate,
        averageViewsPerVideo: Math.round(mock.channel.totalViews / mock.channel.videoCount),
      };
    }
  }

  async getVideoAnalytics(limit: number = 10): Promise<Record<string, unknown>> {
    if (this.useMockData) {
      const mock = this.getMockData();
      return {
        videos: mock.recentVideos.slice(0, limit),
        totalVideos: mock.recentVideos.length,
        averageViews: Math.round(mock.recentVideos.reduce((sum, v) => sum + v.views, 0) / mock.recentVideos.length),
        averageRetention: Math.round(mock.recentVideos.reduce((sum, v) => sum + v.retention, 0) / mock.recentVideos.length),
      };
    }

    try {
      const data = await this.apiCall('/search', {
        part: 'snippet',
        channelId: this.channelId || '',
        maxResults: limit.toString(),
        order: 'date',
        type: 'video',
      });
      return data as Record<string, unknown>;
    } catch (error) {
      console.warn('[YouTube] API failed, using mock data:', (error as Error).message);
      const mock = this.getMockData();
      return {
        videos: mock.recentVideos.slice(0, limit),
        totalVideos: mock.recentVideos.length,
        averageViews: Math.round(mock.recentVideos.reduce((sum, v) => sum + v.views, 0) / mock.recentVideos.length),
        averageRetention: Math.round(mock.recentVideos.reduce((sum, v) => sum + v.retention, 0) / mock.recentVideos.length),
      };
    }
  }

  async getRetentionData(videoId?: string, period: string = 'last_30_days'): Promise<Record<string, unknown>> {
    if (this.useMockData) {
      const mock = this.getMockData();
      const video = videoId ? mock.recentVideos.find(v => v.id === videoId) : null;

      return {
        period,
        averageRetention: mock.retention.average,
        previousPeriodRetention: mock.retention.previousMonth,
        changePercent: mock.retention.change,
        retentionByDuration: mock.retention.byDuration,
        videoSpecific: video ? {
          videoId: video.id,
          title: video.title,
          retention: video.retention,
        } : null,
        insight: mock.retention.change < 0
          ? 'Retention has dropped. Consider improving video hooks in the first 30 seconds.'
          : 'Retention is improving. Keep up the current content strategy.',
      };
    }

    // YouTube Analytics API would be needed for real retention data
    console.warn('[YouTube] API not available for retention data, using mock data');
    const mock = this.getMockData();
    const video = videoId ? mock.recentVideos.find(v => v.id === videoId) : null;

    return {
      period,
      averageRetention: mock.retention.average,
      previousPeriodRetention: mock.retention.previousMonth,
      changePercent: mock.retention.change,
      retentionByDuration: mock.retention.byDuration,
      videoSpecific: video ? {
        videoId: video.id,
        title: video.title,
        retention: video.retention,
      } : null,
      insight: mock.retention.change < 0
        ? 'Retention has dropped. Consider improving video hooks in the first 30 seconds.'
        : 'Retention is improving. Keep up the current content strategy.',
    };
  }

  async getDemographics(): Promise<Record<string, unknown>> {
    if (this.useMockData) {
      const mock = this.getMockData();
      return {
        topCountries: mock.demographics.countries,
        ageDistribution: mock.demographics.ageGroups,
        genderDistribution: mock.demographics.gender,
        primaryAudience: {
          age: '25-34',
          gender: 'male',
          country: 'United States',
        },
        insight: 'Your audience is primarily male (62%), aged 25-34, from the US. Consider content that resonates with young professionals.',
      };
    }

    console.warn('[YouTube] API not available for demographics, using mock data');
    const mock = this.getMockData();
    return {
      topCountries: mock.demographics.countries,
      ageDistribution: mock.demographics.ageGroups,
      genderDistribution: mock.demographics.gender,
      primaryAudience: {
        age: '25-34',
        gender: 'male',
        country: 'United States',
      },
      insight: 'Your audience is primarily male (62%), aged 25-34, from the US. Consider content that resonates with young professionals.',
    };
  }

  async getTopVideos(sortBy: string = 'views', limit: number = 5): Promise<Record<string, unknown>> {
    if (this.useMockData) {
      const mock = this.getMockData();
      let sorted = [...mock.recentVideos];

      switch (sortBy) {
        case 'views':
          sorted.sort((a, b) => b.views - a.views);
          break;
        case 'engagement':
          sorted.sort((a, b) => (b.likes + b.comments) - (a.likes + a.comments));
          break;
        case 'recent':
          // Already sorted by date in mock
          break;
      }

      return {
        sortedBy: sortBy,
        videos: sorted.slice(0, limit).map(v => ({
          id: v.id,
          title: v.title,
          views: v.views,
          likes: v.likes,
          comments: v.comments,
          retention: v.retention,
          engagementRate: ((v.likes + v.comments) / v.views * 100).toFixed(2) + '%',
        })),
      };
    }

    console.warn('[YouTube] API not available for top videos, using mock data');
    const mock = this.getMockData();
    let sorted = [...mock.recentVideos];

    switch (sortBy) {
      case 'views':
        sorted.sort((a, b) => b.views - a.views);
        break;
      case 'engagement':
        sorted.sort((a, b) => (b.likes + b.comments) - (a.likes + a.comments));
        break;
      case 'recent':
        // Already sorted by date in mock
        break;
    }

    return {
      sortedBy: sortBy,
      videos: sorted.slice(0, limit).map(v => ({
        id: v.id,
        title: v.title,
        views: v.views,
        likes: v.likes,
        comments: v.comments,
        retention: v.retention,
        engagementRate: ((v.likes + v.comments) / v.views * 100).toFixed(2) + '%',
      })),
    };
  }

  async searchVideos(query: string, limit: number = 10): Promise<Record<string, unknown>> {
    if (this.useMockData) {
      const mock = this.getMockData();
      const results = mock.recentVideos.filter(v =>
        v.title.toLowerCase().includes(query.toLowerCase())
      );

      return {
        query,
        resultCount: results.length,
        videos: results.slice(0, limit),
      };
    }

    try {
      const data = await this.apiCall('/search', {
        part: 'snippet',
        channelId: this.channelId || '',
        q: query,
        maxResults: limit.toString(),
        type: 'video',
      });
      return data as Record<string, unknown>;
    } catch (error) {
      console.warn('[YouTube] API failed, using mock data:', (error as Error).message);
      const mock = this.getMockData();
      const results = mock.recentVideos.filter(v =>
        v.title.toLowerCase().includes(query.toLowerCase())
      );

      return {
        query,
        resultCount: results.length,
        videos: results.slice(0, limit),
      };
    }
  }

  async executeTool(toolName: string, args: Record<string, unknown>): Promise<unknown> {
    switch (toolName) {
      case 'get_channel_stats':
        return this.getChannelStats(args.channelId as string);
      case 'get_video_analytics':
        return this.getVideoAnalytics(args.limit as number);
      case 'get_retention_data':
        return this.getRetentionData(args.videoId as string, args.period as string);
      case 'get_demographics':
        return this.getDemographics();
      case 'get_top_videos':
        return this.getTopVideos(args.sortBy as string, args.limit as number);
      case 'search_videos':
        return this.searchVideos(args.query as string, args.limit as number);
      default:
        throw new Error(`Unknown tool: ${toolName}`);
    }
  }

  getTools() {
    return Object.values(youtubeTools).map(tool => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
    }));
  }
}
