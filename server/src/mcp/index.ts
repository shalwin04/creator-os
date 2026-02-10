// MCP Module - Model Context Protocol implementation for Studio.ai

export { mcpClient, MCPClient } from './client.js';
export type { MCPClientConfig, ToolResult, ServerName } from './client.js';

// Individual servers (for direct access if needed)
export { RevenueCatMCPServer, revenuecatTools } from './servers/revenuecat.js';
export { YouTubeMCPServer, youtubeTools } from './servers/youtube.js';
export { NotionMCPServer, notionTools } from './servers/notion.js';
export { GDriveMCPServer, gdriveTools } from './servers/gdrive.js';
