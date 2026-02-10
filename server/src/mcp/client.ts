import { RevenueCatMCPServer } from './servers/revenuecat.js';
import { YouTubeMCPServer } from './servers/youtube.js';
import { NotionMCPServer } from './servers/notion.js';
import { GDriveMCPServer } from './servers/gdrive.js';
import { tokenStore } from '../middleware/tokenStore.js';

// MCP Client configuration
interface MCPClientConfig {
  revenuecat?: {
    apiKey: string;
    projectId?: string;
  };
  youtube?: {
    apiKey: string;
    channelId?: string;
  };
  notion?: {
    apiKey: string;
    databaseId?: string;
  };
  gdrive?: {
    apiKey?: string;
    accessToken?: string;
  };
}

// Tool result interface
interface ToolResult {
  success: boolean;
  data?: unknown;
  error?: string;
  server: string;
  tool: string;
  executionTime: number;
}

// Available servers type
type ServerName = 'revenuecat' | 'youtube' | 'notion' | 'gdrive';

/**
 * MCP Client - Unified interface for all MCP servers
 *
 * This client manages connections to multiple MCP servers and provides
 * a single interface for agents to execute tools across all services.
 */
export class MCPClient {
  private servers: Map<ServerName, RevenueCatMCPServer | YouTubeMCPServer | NotionMCPServer | GDriveMCPServer>;
  private initialized: boolean = false;

  constructor() {
    this.servers = new Map();
  }

  /**
   * Initialize all MCP servers with configuration
   */
  initialize(config: MCPClientConfig = {}): void {
    console.log('[MCP Client] Initializing servers...');

    // Check token store for OAuth tokens (user: demo-user)
    const userId = 'demo-user';
    const googleToken = tokenStore.getGoogleAccessToken(userId);
    const notionToken = tokenStore.getNotionAccessToken(userId);

    // Initialize RevenueCat server
    this.servers.set('revenuecat', new RevenueCatMCPServer({
      apiKey: config.revenuecat?.apiKey || process.env.REVENUECAT_API_KEY || '',
      projectId: config.revenuecat?.projectId || process.env.REVENUECAT_PROJECT_ID,
    }));

    // Initialize YouTube server (uses Google OAuth token if available)
    this.servers.set('youtube', new YouTubeMCPServer({
      apiKey: config.youtube?.apiKey || process.env.YOUTUBE_API_KEY || '',
      channelId: config.youtube?.channelId || process.env.YOUTUBE_CHANNEL_ID,
      accessToken: googleToken,
    }));

    // Initialize Notion server
    this.servers.set('notion', new NotionMCPServer({
      apiKey: notionToken || config.notion?.apiKey || process.env.NOTION_API_KEY || '',
      databaseId: config.notion?.databaseId || process.env.NOTION_DATABASE_ID,
    }));

    // Initialize Google Drive server (uses Google OAuth token)
    this.servers.set('gdrive', new GDriveMCPServer({
      apiKey: config.gdrive?.apiKey || process.env.GOOGLE_CLIENT_ID,
      accessToken: googleToken || config.gdrive?.accessToken,
    }));

    this.initialized = true;
    console.log('[MCP Client] All servers initialized');
  }

  /**
   * Re-initialize servers with fresh OAuth tokens
   */
  refreshWithTokens(userId: string = 'demo-user'): void {
    console.log('[MCP Client] Refreshing servers with OAuth tokens...');
    const googleToken = tokenStore.getGoogleAccessToken(userId);
    const notionToken = tokenStore.getNotionAccessToken(userId);

    // Re-create YouTube server with OAuth token
    if (googleToken) {
      this.servers.set('youtube', new YouTubeMCPServer({
        apiKey: process.env.YOUTUBE_API_KEY || '',
        channelId: process.env.YOUTUBE_CHANNEL_ID,
        accessToken: googleToken,
      }));

      this.servers.set('gdrive', new GDriveMCPServer({
        accessToken: googleToken,
      }));
      console.log('[MCP Client] YouTube + Drive updated with Google OAuth token');
    }

    // Re-create Notion server with OAuth token
    if (notionToken) {
      this.servers.set('notion', new NotionMCPServer({
        apiKey: notionToken,
        databaseId: process.env.NOTION_DATABASE_ID,
      }));
      console.log('[MCP Client] Notion updated with OAuth token');
    }
  }

  /**
   * Get a specific server instance
   */
  getServer(name: ServerName): RevenueCatMCPServer | YouTubeMCPServer | NotionMCPServer | GDriveMCPServer | undefined {
    return this.servers.get(name);
  }

  /**
   * Get all available tools across all servers
   */
  getAllTools(): Array<{ server: string; name: string; description: string }> {
    if (!this.initialized) {
      this.initialize();
    }

    const allTools: Array<{ server: string; name: string; description: string }> = [];

    this.servers.forEach((server, serverName) => {
      const tools = server.getTools();
      tools.forEach(tool => {
        allTools.push({
          server: serverName,
          name: tool.name,
          description: tool.description,
        });
      });
    });

    return allTools;
  }

  /**
   * Get tools for a specific server
   */
  getServerTools(serverName: ServerName): Array<{ name: string; description: string }> {
    const server = this.servers.get(serverName);
    if (!server) {
      return [];
    }
    return server.getTools();
  }

  /**
   * Execute a tool on a specific server
   */
  async executeTool(serverName: ServerName, toolName: string, args: Record<string, unknown> = {}): Promise<ToolResult> {
    if (!this.initialized) {
      this.initialize();
    }

    const startTime = Date.now();
    const server = this.servers.get(serverName);

    if (!server) {
      return {
        success: false,
        error: `Server "${serverName}" not found`,
        server: serverName,
        tool: toolName,
        executionTime: Date.now() - startTime,
      };
    }

    try {
      console.log(`[MCP Client] Executing ${serverName}.${toolName}`, args);
      const data = await server.executeTool(toolName, args);

      return {
        success: true,
        data,
        server: serverName,
        tool: toolName,
        executionTime: Date.now() - startTime,
      };
    } catch (error) {
      console.error(`[MCP Client] Error executing ${serverName}.${toolName}:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        server: serverName,
        tool: toolName,
        executionTime: Date.now() - startTime,
      };
    }
  }

  /**
   * Execute multiple tools in parallel
   */
  async executeToolsBatch(
    requests: Array<{ server: ServerName; tool: string; args?: Record<string, unknown> }>
  ): Promise<ToolResult[]> {
    return Promise.all(
      requests.map(req => this.executeTool(req.server, req.tool, req.args || {}))
    );
  }

  /**
   * Convenience methods for each service
   */

  // RevenueCat methods
  async getRevenue(period?: string): Promise<ToolResult> {
    return this.executeTool('revenuecat', 'get_mrr', { period });
  }

  async getSubscribers(status?: string): Promise<ToolResult> {
    return this.executeTool('revenuecat', 'get_subscribers', { status });
  }

  async getChurn(period?: string): Promise<ToolResult> {
    return this.executeTool('revenuecat', 'get_churn', { period });
  }

  async getRevenueOverview(): Promise<ToolResult> {
    return this.executeTool('revenuecat', 'get_overview', {});
  }

  // YouTube methods
  async getChannelStats(): Promise<ToolResult> {
    return this.executeTool('youtube', 'get_channel_stats', {});
  }

  async getVideoAnalytics(limit?: number): Promise<ToolResult> {
    return this.executeTool('youtube', 'get_video_analytics', { limit });
  }

  async getRetention(period?: string): Promise<ToolResult> {
    return this.executeTool('youtube', 'get_retention_data', { period });
  }

  async getDemographics(): Promise<ToolResult> {
    return this.executeTool('youtube', 'get_demographics', {});
  }

  // Notion methods
  async getTasks(status?: string, priority?: string): Promise<ToolResult> {
    return this.executeTool('notion', 'get_tasks', { status, priority });
  }

  async getOverdueTasks(): Promise<ToolResult> {
    return this.executeTool('notion', 'get_overdue', {});
  }

  async getSchedule(period?: string): Promise<ToolResult> {
    return this.executeTool('notion', 'get_schedule', { period });
  }

  async createTask(title: string, dueDate?: string, priority?: string): Promise<ToolResult> {
    return this.executeTool('notion', 'create_task', { title, dueDate, priority });
  }

  // Google Drive methods
  async searchFiles(query: string, fileType?: string): Promise<ToolResult> {
    return this.executeTool('gdrive', 'search_files', { query, fileType });
  }

  async getRecentFiles(limit?: number): Promise<ToolResult> {
    return this.executeTool('gdrive', 'get_recent_files', { limit });
  }

  async getStorageInfo(): Promise<ToolResult> {
    return this.executeTool('gdrive', 'get_storage_info', {});
  }

  async listFolder(folderPath?: string): Promise<ToolResult> {
    return this.executeTool('gdrive', 'list_folder', { folderPath });
  }
}

// Singleton instance (initialized lazily after dotenv loads)
export const mcpClient = new MCPClient();

export type { MCPClientConfig, ToolResult, ServerName };
