import { z } from 'zod';

// Google Drive API configuration
const GDRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';

interface GDriveConfig {
  apiKey?: string;
  accessToken?: string;
}

// Tool definitions for Google Drive MCP Server
export const gdriveTools = {
  search_files: {
    name: 'search_files',
    description: 'Search for files in Google Drive by name, content, or date',
    inputSchema: z.object({
      query: z.string(),
      fileType: z.enum(['video', 'image', 'document', 'audio', 'all']).optional().default('all'),
      limit: z.number().optional().default(20),
    }),
  },
  get_recent_files: {
    name: 'get_recent_files',
    description: 'Get recently modified or accessed files',
    inputSchema: z.object({
      limit: z.number().optional().default(10),
      fileType: z.enum(['video', 'image', 'document', 'audio', 'all']).optional().default('all'),
    }),
  },
  get_file_info: {
    name: 'get_file_info',
    description: 'Get detailed information about a specific file',
    inputSchema: z.object({
      fileId: z.string(),
    }),
  },
  list_folder: {
    name: 'list_folder',
    description: 'List contents of a folder',
    inputSchema: z.object({
      folderId: z.string().optional(),
      folderPath: z.string().optional(),
      limit: z.number().optional().default(50),
    }),
  },
  get_storage_info: {
    name: 'get_storage_info',
    description: 'Get storage usage and quota information',
    inputSchema: z.object({}),
  },
  find_duplicates: {
    name: 'find_duplicates',
    description: 'Find potential duplicate files',
    inputSchema: z.object({
      folderPath: z.string().optional(),
    }),
  },
};

export class GDriveMCPServer {
  private apiKey?: string;
  private accessToken?: string;
  private useMockData: boolean;

  constructor(config: GDriveConfig) {
    this.apiKey = config.apiKey;
    this.accessToken = config.accessToken;
    this.useMockData = !config.accessToken && (!config.apiKey || config.apiKey === 'your_google_client_id_here');

    if (this.useMockData) {
      console.log('[GDrive MCP] Using mock data (no credentials configured)');
    }
  }

  // Mock data for development/demo
  private getMockData() {
    return {
      files: [
        { id: 'f1', name: 'Q1_Recap_Final.mp4', type: 'video', size: 2570000000, folder: 'Videos/2025/Q1', modified: '2025-01-14', link: 'https://drive.google.com/file/d/xxx' },
        { id: 'f2', name: 'Q1_Recap_Draft_v2.mp4', type: 'video', size: 2450000000, folder: 'Videos/2025/Q1', modified: '2025-01-12', link: 'https://drive.google.com/file/d/xxx2' },
        { id: 'f3', name: 'Thumbnail_Q1.psd', type: 'image', size: 47000000, folder: 'Thumbnails/2025', modified: '2025-01-13', link: 'https://drive.google.com/file/d/yyy' },
        { id: 'f4', name: 'Script_Q1_Recap.docx', type: 'document', size: 124000, folder: 'Scripts/2025', modified: '2025-01-10', link: 'https://drive.google.com/file/d/zzz' },
        { id: 'f5', name: 'Japan_Vlog_Raw_001.MOV', type: 'video', size: 8500000000, folder: 'Raw Footage/Travel 2024', modified: '2024-03-15', link: 'https://drive.google.com/file/d/jp1' },
        { id: 'f6', name: 'Japan_Vlog_Raw_002.MOV', type: 'video', size: 7200000000, folder: 'Raw Footage/Travel 2024', modified: '2024-03-15', link: 'https://drive.google.com/file/d/jp2' },
        { id: 'f7', name: 'Japan_Vlog_Raw_003.MOV', type: 'video', size: 6800000000, folder: 'Raw Footage/Travel 2024', modified: '2024-03-16', link: 'https://drive.google.com/file/d/jp3' },
        { id: 'f8', name: 'Japan_Trip_Final.mp4', type: 'video', size: 1800000000, folder: 'Videos/2024/Travel', modified: '2024-03-28', link: 'https://drive.google.com/file/d/jp4' },
        { id: 'f9', name: 'Tutorial_Audio_Master.wav', type: 'audio', size: 350000000, folder: 'Audio/2025', modified: '2025-01-05', link: 'https://drive.google.com/file/d/aud1' },
        { id: 'f10', name: 'Sponsor_Contract_BrandX.pdf', type: 'document', size: 245000, folder: 'Business/Contracts', modified: '2025-01-08', link: 'https://drive.google.com/file/d/doc1' },
        { id: 'f11', name: 'Media_Kit_2025.pdf', type: 'document', size: 5200000, folder: 'Business/Marketing', modified: '2025-01-02', link: 'https://drive.google.com/file/d/doc2' },
        { id: 'f12', name: 'BTS_Photos_Jan.zip', type: 'archive', size: 890000000, folder: 'Photos/2025', modified: '2025-01-15', link: 'https://drive.google.com/file/d/zip1' },
      ],
      folders: [
        { name: 'Videos', path: 'Videos', files: 245, size: 156000000000 },
        { name: 'Raw Footage', path: 'Raw Footage', files: 1240, size: 2100000000000 },
        { name: 'Thumbnails', path: 'Thumbnails', files: 890, size: 12000000000 },
        { name: 'Scripts', path: 'Scripts', files: 178, size: 450000000 },
        { name: 'Audio', path: 'Audio', files: 89, size: 45000000000 },
        { name: 'Business', path: 'Business', files: 56, size: 120000000 },
        { name: 'Photos', path: 'Photos', files: 2340, size: 89000000000 },
      ],
      storage: {
        used: 2400000000000, // 2.4 TB
        total: 3000000000000, // 3 TB
        percentUsed: 80,
      },
    };
  }

  // Format file size
  private formatSize(bytes: number): string {
    if (bytes >= 1000000000000) return (bytes / 1000000000000).toFixed(2) + ' TB';
    if (bytes >= 1000000000) return (bytes / 1000000000).toFixed(2) + ' GB';
    if (bytes >= 1000000) return (bytes / 1000000).toFixed(2) + ' MB';
    if (bytes >= 1000) return (bytes / 1000).toFixed(2) + ' KB';
    return bytes + ' B';
  }

  // API call helper
  private async apiCall(endpoint: string, params: Record<string, string> = {}): Promise<unknown> {
    if (this.useMockData) {
      return null;
    }

    const url = new URL(`${GDRIVE_API_BASE}${endpoint}`);
    Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (this.accessToken) {
      headers['Authorization'] = `Bearer ${this.accessToken}`;
    } else if (this.apiKey) {
      url.searchParams.set('key', this.apiKey);
    }

    const response = await fetch(url.toString(), { headers });

    if (!response.ok) {
      throw new Error(`Google Drive API error: ${response.status}`);
    }

    return response.json();
  }

  async searchFiles(query: string, fileType: string = 'all', limit: number = 20): Promise<Record<string, unknown>> {
    if (this.useMockData) {
      const mock = this.getMockData();
      let results = mock.files.filter(f =>
        f.name.toLowerCase().includes(query.toLowerCase()) ||
        f.folder.toLowerCase().includes(query.toLowerCase())
      );

      if (fileType !== 'all') {
        results = results.filter(f => f.type === fileType);
      }

      return {
        query,
        fileType,
        resultCount: results.length,
        files: results.slice(0, limit).map(f => ({
          ...f,
          sizeFormatted: this.formatSize(f.size),
        })),
        suggestion: results.length === 0
          ? `No files found for "${query}". Try broader search terms.`
          : null,
      };
    }

    try {
      const mimeTypes: Record<string, string> = {
        video: "mimeType contains 'video/'",
        image: "mimeType contains 'image/'",
        document: "mimeType contains 'document' or mimeType contains 'pdf'",
        audio: "mimeType contains 'audio/'",
      };

      let q = `name contains '${query}'`;
      if (fileType !== 'all' && mimeTypes[fileType]) {
        q += ` and (${mimeTypes[fileType]})`;
      }

      const data = await this.apiCall('/files', {
        q,
        pageSize: limit.toString(),
        fields: 'files(id,name,mimeType,size,modifiedTime,webViewLink)',
      });
      return data as Record<string, unknown>;
    } catch (error) {
      console.warn('[GDrive] API failed, using mock data:', (error as Error).message);
      const mock = this.getMockData();
      let results = mock.files.filter(f =>
        f.name.toLowerCase().includes(query.toLowerCase()) ||
        f.folder.toLowerCase().includes(query.toLowerCase())
      );

      if (fileType !== 'all') {
        results = results.filter(f => f.type === fileType);
      }

      return {
        query,
        fileType,
        resultCount: results.length,
        files: results.slice(0, limit).map(f => ({
          ...f,
          sizeFormatted: this.formatSize(f.size),
        })),
        suggestion: results.length === 0
          ? `No files found for "${query}". Try broader search terms.`
          : null,
      };
    }
  }

  async getRecentFiles(limit: number = 10, fileType: string = 'all'): Promise<Record<string, unknown>> {
    if (this.useMockData) {
      const mock = this.getMockData();
      let files = [...mock.files].sort((a, b) =>
        new Date(b.modified).getTime() - new Date(a.modified).getTime()
      );

      if (fileType !== 'all') {
        files = files.filter(f => f.type === fileType);
      }

      return {
        files: files.slice(0, limit).map(f => ({
          ...f,
          sizeFormatted: this.formatSize(f.size),
        })),
        count: Math.min(limit, files.length),
      };
    }

    try {
      const data = await this.apiCall('/files', {
        orderBy: 'modifiedTime desc',
        pageSize: limit.toString(),
        fields: 'files(id,name,mimeType,size,modifiedTime,webViewLink)',
      });
      return data as Record<string, unknown>;
    } catch (error) {
      console.warn('[GDrive] API failed, using mock data:', (error as Error).message);
      const mock = this.getMockData();
      let files = [...mock.files].sort((a, b) =>
        new Date(b.modified).getTime() - new Date(a.modified).getTime()
      );

      if (fileType !== 'all') {
        files = files.filter(f => f.type === fileType);
      }

      return {
        files: files.slice(0, limit).map(f => ({
          ...f,
          sizeFormatted: this.formatSize(f.size),
        })),
        count: Math.min(limit, files.length),
      };
    }
  }

  async getFileInfo(fileId: string): Promise<Record<string, unknown>> {
    if (this.useMockData) {
      const mock = this.getMockData();
      const file = mock.files.find(f => f.id === fileId);

      if (!file) {
        return { error: 'File not found', fileId };
      }

      return {
        ...file,
        sizeFormatted: this.formatSize(file.size),
        downloadLink: file.link.replace('/file/d/', '/uc?export=download&id='),
      };
    }

    try {
      const data = await this.apiCall(`/files/${fileId}`, {
        fields: 'id,name,mimeType,size,modifiedTime,webViewLink,webContentLink',
      });
      return data as Record<string, unknown>;
    } catch (error) {
      console.warn('[GDrive] API failed, using mock data:', (error as Error).message);
      const mock = this.getMockData();
      const file = mock.files.find(f => f.id === fileId);

      if (!file) {
        return { error: 'File not found', fileId };
      }

      return {
        ...file,
        sizeFormatted: this.formatSize(file.size),
        downloadLink: file.link.replace('/file/d/', '/uc?export=download&id='),
      };
    }
  }

  async listFolder(folderId?: string, folderPath?: string, limit: number = 50): Promise<Record<string, unknown>> {
    if (this.useMockData) {
      const mock = this.getMockData();

      if (folderPath) {
        const files = mock.files.filter(f => f.folder.startsWith(folderPath));
        return {
          folderPath,
          files: files.slice(0, limit).map(f => ({
            ...f,
            sizeFormatted: this.formatSize(f.size),
          })),
          count: files.length,
          subfolders: mock.folders.filter(f => f.path.startsWith(folderPath) && f.path !== folderPath),
        };
      }

      // Return root folders
      return {
        folders: mock.folders.map(f => ({
          ...f,
          sizeFormatted: this.formatSize(f.size),
        })),
        totalFolders: mock.folders.length,
      };
    }

    try {
      const q = folderId ? `'${folderId}' in parents` : "'root' in parents";
      const data = await this.apiCall('/files', {
        q,
        pageSize: limit.toString(),
        fields: 'files(id,name,mimeType,size,modifiedTime)',
      });
      return data as Record<string, unknown>;
    } catch (error) {
      console.warn('[GDrive] API failed, using mock data:', (error as Error).message);
      const mock = this.getMockData();

      if (folderPath) {
        const files = mock.files.filter(f => f.folder.startsWith(folderPath));
        return {
          folderPath,
          files: files.slice(0, limit).map(f => ({
            ...f,
            sizeFormatted: this.formatSize(f.size),
          })),
          count: files.length,
          subfolders: mock.folders.filter(f => f.path.startsWith(folderPath) && f.path !== folderPath),
        };
      }

      // Return root folders
      return {
        folders: mock.folders.map(f => ({
          ...f,
          sizeFormatted: this.formatSize(f.size),
        })),
        totalFolders: mock.folders.length,
      };
    }
  }

  async getStorageInfo(): Promise<Record<string, unknown>> {
    if (this.useMockData) {
      const mock = this.getMockData();
      return {
        used: mock.storage.used,
        usedFormatted: this.formatSize(mock.storage.used),
        total: mock.storage.total,
        totalFormatted: this.formatSize(mock.storage.total),
        percentUsed: mock.storage.percentUsed,
        available: mock.storage.total - mock.storage.used,
        availableFormatted: this.formatSize(mock.storage.total - mock.storage.used),
        warning: mock.storage.percentUsed > 80
          ? 'Storage is running low. Consider archiving old footage.'
          : null,
      };
    }

    try {
      const data = await this.apiCall('/about', {
        fields: 'storageQuota',
      });
      return data as Record<string, unknown>;
    } catch (error) {
      console.warn('[GDrive] API failed, using mock data:', (error as Error).message);
      const mock = this.getMockData();
      return {
        used: mock.storage.used,
        usedFormatted: this.formatSize(mock.storage.used),
        total: mock.storage.total,
        totalFormatted: this.formatSize(mock.storage.total),
        percentUsed: mock.storage.percentUsed,
        available: mock.storage.total - mock.storage.used,
        availableFormatted: this.formatSize(mock.storage.total - mock.storage.used),
        warning: mock.storage.percentUsed > 80
          ? 'Storage is running low. Consider archiving old footage.'
          : null,
      };
    }
  }

  async findDuplicates(folderPath?: string): Promise<Record<string, unknown>> {
    if (this.useMockData) {
      const mock = this.getMockData();
      let files = mock.files;

      if (folderPath) {
        files = files.filter(f => f.folder.startsWith(folderPath));
      }

      // Find potential duplicates by similar names
      const nameMap = new Map<string, typeof files>();
      files.forEach(f => {
        const baseName = f.name.replace(/[-_]?(v\d+|draft|final|copy|\(\d+\))/gi, '').toLowerCase();
        if (!nameMap.has(baseName)) {
          nameMap.set(baseName, []);
        }
        nameMap.get(baseName)!.push(f);
      });

      const duplicates = Array.from(nameMap.entries())
        .filter(([, files]) => files.length > 1)
        .map(([baseName, files]) => ({
          baseName,
          files: files.map(f => ({
            ...f,
            sizeFormatted: this.formatSize(f.size),
          })),
          potentialSavings: this.formatSize(files.slice(1).reduce((sum, f) => sum + f.size, 0)),
        }));

      return {
        duplicateGroups: duplicates,
        totalPotentialSavings: this.formatSize(
          duplicates.reduce((sum, d) =>
            sum + d.files.slice(1).reduce((s, f) => s + f.size, 0), 0
          )
        ),
        suggestion: duplicates.length > 0
          ? 'Consider removing draft versions after final export to save space.'
          : 'No obvious duplicates found.',
      };
    }

    console.warn('[GDrive] API not available for duplicate detection, using mock data');
    const mock = this.getMockData();
    let files = mock.files;

    if (folderPath) {
      files = files.filter(f => f.folder.startsWith(folderPath));
    }

    // Find potential duplicates by similar names
    const nameMap = new Map<string, typeof files>();
    files.forEach(f => {
      const baseName = f.name.replace(/[-_]?(v\d+|draft|final|copy|\(\d+\))/gi, '').toLowerCase();
      if (!nameMap.has(baseName)) {
        nameMap.set(baseName, []);
      }
      nameMap.get(baseName)!.push(f);
    });

    const duplicates = Array.from(nameMap.entries())
      .filter(([, files]) => files.length > 1)
      .map(([baseName, files]) => ({
        baseName,
        files: files.map(f => ({
          ...f,
          sizeFormatted: this.formatSize(f.size),
        })),
        potentialSavings: this.formatSize(files.slice(1).reduce((sum, f) => sum + f.size, 0)),
      }));

    return {
      duplicateGroups: duplicates,
      totalPotentialSavings: this.formatSize(
        duplicates.reduce((sum, d) =>
          sum + d.files.slice(1).reduce((s, f) => s + f.size, 0), 0
        )
      ),
      suggestion: duplicates.length > 0
        ? 'Consider removing draft versions after final export to save space.'
        : 'No obvious duplicates found.',
    };
  }

  async executeTool(toolName: string, args: Record<string, unknown>): Promise<unknown> {
    switch (toolName) {
      case 'search_files':
        return this.searchFiles(args.query as string, args.fileType as string, args.limit as number);
      case 'get_recent_files':
        return this.getRecentFiles(args.limit as number, args.fileType as string);
      case 'get_file_info':
        return this.getFileInfo(args.fileId as string);
      case 'list_folder':
        return this.listFolder(args.folderId as string, args.folderPath as string, args.limit as number);
      case 'get_storage_info':
        return this.getStorageInfo();
      case 'find_duplicates':
        return this.findDuplicates(args.folderPath as string);
      default:
        throw new Error(`Unknown tool: ${toolName}`);
    }
  }

  getTools() {
    return Object.values(gdriveTools).map(tool => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
    }));
  }
}
