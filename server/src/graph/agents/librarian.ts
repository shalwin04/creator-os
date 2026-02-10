import { AIMessage } from '@langchain/core/messages';
import { StudioStateType } from '../state.js';
import { mcpClient } from '../../mcp/index.js';

/**
 * Librarian Agent - Handles file/asset search via MCP (Google Drive)
 *
 * Tools available:
 * - search_files: Search for files by name or content
 * - get_recent_files: Get recently modified files
 * - get_file_info: Get details about a specific file
 * - list_folder: List folder contents
 * - get_storage_info: Storage usage and quota
 * - find_duplicates: Find potential duplicate files
 */
export async function librarianNode(state: StudioStateType): Promise<Partial<StudioStateType>> {
  const lastMessage = state.messages[state.messages.length - 1];
  const query = typeof lastMessage?.content === 'string' ? lastMessage.content.toLowerCase() : '';

  console.log('[Librarian Agent] Processing query:', query.substring(0, 50));

  let fileData: Record<string, unknown> = {};
  let summary = '';

  try {
    // Extract search terms from query
    const searchTerms = ['japan', 'tutorial', 'vlog', 'raw', 'footage', 'thumbnail', 'script', 'contract', 'sponsor'];
    const matchedTerm = searchTerms.find(term => query.includes(term));

    if (query.includes('storage') || query.includes('space') || query.includes('quota')) {
      // Get storage info
      const result = await mcpClient.getStorageInfo();
      if (result.success) {
        fileData = result.data as Record<string, unknown>;
        const data = fileData as {
          usedFormatted: string;
          totalFormatted: string;
          percentUsed: number;
          availableFormatted: string;
          warning: string | null;
        };
        summary = `Storage: ${data.usedFormatted} used of ${data.totalFormatted} (${data.percentUsed}%). ${data.availableFormatted} available.`;
        if (data.warning) {
          summary += ` Warning: ${data.warning}`;
        }
      }
    } else if (query.includes('recent') || query.includes('latest') || query.includes('new')) {
      // Get recent files
      const result = await mcpClient.getRecentFiles(10);
      if (result.success) {
        fileData = result.data as Record<string, unknown>;
        const data = fileData as {
          files: Array<{ name: string; modified: string; folder: string }>;
          count: number;
        };
        const recentFiles = data.files?.slice(0, 3) || [];
        summary = `Recent files (${data.count}): ${recentFiles.map(f => f.name).join(', ')}`;
      }
    } else if (query.includes('duplicate') || query.includes('cleanup') || query.includes('organize')) {
      // Find duplicates
      const result = await mcpClient.executeTool('gdrive', 'find_duplicates', {});
      if (result.success) {
        fileData = result.data as Record<string, unknown>;
        const data = fileData as {
          duplicateGroups: Array<{ baseName: string; files: unknown[] }>;
          totalPotentialSavings: string;
          suggestion: string;
        };
        summary = `Found ${data.duplicateGroups?.length || 0} potential duplicate groups. ${data.totalPotentialSavings} could be saved. ${data.suggestion}`;
      }
    } else if (query.includes('folder') || query.includes('directory') || query.includes('organize')) {
      // List folders
      const result = await mcpClient.listFolder();
      if (result.success) {
        fileData = result.data as Record<string, unknown>;
        const data = fileData as {
          folders: Array<{ name: string; files: number; sizeFormatted: string }>;
          totalFolders: number;
        };
        summary = `Drive structure: ${data.totalFolders} main folders. Largest: ${data.folders?.[0]?.name} (${data.folders?.[0]?.files} files, ${data.folders?.[0]?.sizeFormatted}).`;
      }
    } else if (matchedTerm || query.includes('find') || query.includes('where') || query.includes('search')) {
      // Search for files
      const searchQuery = matchedTerm || extractSearchQuery(query);
      const result = await mcpClient.searchFiles(searchQuery);

      if (result.success) {
        fileData = result.data as Record<string, unknown>;
        const data = fileData as {
          query: string;
          resultCount: number;
          files: Array<{ name: string; folder: string; sizeFormatted: string; link: string }>;
          suggestion: string | null;
        };

        if (data.resultCount > 0) {
          const fileList = data.files?.slice(0, 3).map(f => `"${f.name}" in ${f.folder}`).join(', ');
          summary = `Found ${data.resultCount} files matching "${searchQuery}": ${fileList}`;
        } else {
          summary = data.suggestion || `No files found for "${searchQuery}". Try different search terms.`;
        }
      }
    } else {
      // Default: show recent files and storage
      const [recentResult, storageResult] = await Promise.all([
        mcpClient.getRecentFiles(5),
        mcpClient.getStorageInfo(),
      ]);

      fileData = {
        recent: recentResult.success ? recentResult.data : null,
        storage: storageResult.success ? storageResult.data : null,
      };

      const recent = recentResult.data as { files: Array<{ name: string }> } | null;
      const storage = storageResult.data as { percentUsed: number } | null;

      summary = `Recent file: ${recent?.files?.[0]?.name || 'None'}. Storage: ${storage?.percentUsed || 'N/A'}% used. Try asking me to find specific files like "Japan footage" or "sponsor contracts".`;
    }
  } catch (error) {
    console.error('[Librarian Agent] MCP error:', error);
    summary = 'Unable to access files. Please try again.';
  }

  return {
    context: {
      ...state.context,
      files: fileData,
      fileSummary: summary,
    },
    nextStep: 'synthesizer',
    messages: [new AIMessage({
      content: `[Librarian] ${summary}`,
      additional_kwargs: { agent: 'Librarian' },
    })],
  };
}

// Helper to extract search terms from natural language
function extractSearchQuery(query: string): string {
  // Remove common words and extract meaningful terms
  const stopWords = ['find', 'where', 'is', 'the', 'my', 'can', 'you', 'get', 'show', 'me', 'from', 'for', 'a', 'an'];
  const words = query.split(/\s+/).filter(word =>
    word.length > 2 && !stopWords.includes(word.toLowerCase())
  );
  return words.slice(0, 3).join(' ') || 'recent';
}
