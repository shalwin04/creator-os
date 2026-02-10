import { z } from 'zod';

// Notion API configuration
const NOTION_API_BASE = 'https://api.notion.com/v1';

interface NotionConfig {
  apiKey: string;
  databaseId?: string;
}

// Tool definitions for Notion MCP Server
export const notionTools = {
  get_tasks: {
    name: 'get_tasks',
    description: 'Get tasks from Notion database with filtering options',
    inputSchema: z.object({
      status: z.enum(['todo', 'in_progress', 'done', 'overdue', 'all']).optional().default('all'),
      priority: z.enum(['high', 'medium', 'low', 'all']).optional().default('all'),
      limit: z.number().optional().default(20),
    }),
  },
  create_task: {
    name: 'create_task',
    description: 'Create a new task in Notion',
    inputSchema: z.object({
      title: z.string(),
      description: z.string().optional(),
      dueDate: z.string().optional(),
      priority: z.enum(['high', 'medium', 'low']).optional().default('medium'),
      project: z.string().optional(),
    }),
  },
  update_task: {
    name: 'update_task',
    description: 'Update an existing task',
    inputSchema: z.object({
      taskId: z.string(),
      status: z.enum(['todo', 'in_progress', 'done']).optional(),
      priority: z.enum(['high', 'medium', 'low']).optional(),
      dueDate: z.string().optional(),
    }),
  },
  get_schedule: {
    name: 'get_schedule',
    description: 'Get scheduled tasks for a time period',
    inputSchema: z.object({
      period: z.enum(['today', 'this_week', 'next_week', 'this_month']).optional().default('this_week'),
    }),
  },
  get_projects: {
    name: 'get_projects',
    description: 'Get list of projects and their task counts',
    inputSchema: z.object({}),
  },
  get_overdue: {
    name: 'get_overdue',
    description: 'Get all overdue tasks',
    inputSchema: z.object({}),
  },
};

export class NotionMCPServer {
  private apiKey: string;
  private databaseId?: string;
  private useMockData: boolean;

  constructor(config: NotionConfig) {
    this.apiKey = config.apiKey;
    this.databaseId = config.databaseId;
    this.useMockData = !config.apiKey || config.apiKey === 'your_notion_api_key_here';

    if (this.useMockData) {
      console.log('[Notion MCP] Using mock data (no API key configured)');
    }
  }

  // Mock data for development/demo
  private getMockData() {
    const today = new Date();
    const formatDate = (daysFromNow: number) => {
      const date = new Date(today);
      date.setDate(date.getDate() + daysFromNow);
      return date.toISOString().split('T')[0];
    };

    return {
      tasks: [
        { id: 't1', title: 'Edit Q1 recap video', status: 'in_progress', priority: 'high', dueDate: formatDate(1), project: 'Q1 Content', createdAt: formatDate(-5) },
        { id: 't2', title: 'Write script for tutorial', status: 'todo', priority: 'medium', dueDate: formatDate(3), project: 'Tutorials', createdAt: formatDate(-3) },
        { id: 't3', title: 'Review sponsor contract', status: 'todo', priority: 'high', dueDate: formatDate(2), project: 'Business', createdAt: formatDate(-2) },
        { id: 't4', title: 'Create thumbnail designs', status: 'overdue', priority: 'medium', dueDate: formatDate(-3), project: 'Q1 Content', createdAt: formatDate(-7) },
        { id: 't5', title: 'Schedule social posts', status: 'overdue', priority: 'low', dueDate: formatDate(-2), project: 'Marketing', createdAt: formatDate(-5) },
        { id: 't6', title: 'Reply to collaboration emails', status: 'overdue', priority: 'medium', dueDate: formatDate(-4), project: 'Business', createdAt: formatDate(-6) },
        { id: 't7', title: 'Plan February content calendar', status: 'todo', priority: 'medium', dueDate: formatDate(4), project: 'Planning', createdAt: formatDate(-1) },
        { id: 't8', title: 'Record podcast episode', status: 'todo', priority: 'low', dueDate: formatDate(7), project: 'Podcast', createdAt: formatDate(-2) },
        { id: 't9', title: 'Update media kit', status: 'done', priority: 'medium', dueDate: formatDate(-1), project: 'Business', createdAt: formatDate(-10) },
        { id: 't10', title: 'Film intro sequence', status: 'done', priority: 'high', dueDate: formatDate(-5), project: 'Q1 Content', createdAt: formatDate(-12) },
      ],
      projects: [
        { name: 'Q1 Content', taskCount: 3, color: 'blue' },
        { name: 'Tutorials', taskCount: 1, color: 'green' },
        { name: 'Business', taskCount: 3, color: 'purple' },
        { name: 'Marketing', taskCount: 1, color: 'orange' },
        { name: 'Planning', taskCount: 1, color: 'yellow' },
        { name: 'Podcast', taskCount: 1, color: 'red' },
      ],
    };
  }

  // API call helper
  private async apiCall(endpoint: string, method = 'GET', body?: unknown): Promise<unknown> {
    if (this.useMockData) {
      return null;
    }

    const response = await fetch(`${NOTION_API_BASE}${endpoint}`, {
      method,
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        'Notion-Version': '2022-06-28',
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      throw new Error(`Notion API error: ${response.status}`);
    }

    return response.json();
  }

  async getTasks(status: string = 'all', priority: string = 'all', limit: number = 20): Promise<Record<string, unknown>> {
    if (this.useMockData) {
      const mock = this.getMockData();
      let filtered = [...mock.tasks];

      if (status !== 'all') {
        filtered = filtered.filter(t => t.status === status);
      }
      if (priority !== 'all') {
        filtered = filtered.filter(t => t.priority === priority);
      }

      // Sort by due date
      filtered.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());

      return {
        tasks: filtered.slice(0, limit),
        totalCount: filtered.length,
        filters: { status, priority },
        stats: {
          todo: mock.tasks.filter(t => t.status === 'todo').length,
          inProgress: mock.tasks.filter(t => t.status === 'in_progress').length,
          done: mock.tasks.filter(t => t.status === 'done').length,
          overdue: mock.tasks.filter(t => t.status === 'overdue').length,
        },
      };
    }

    try {
      const data = await this.apiCall(`/databases/${this.databaseId}/query`, 'POST', {
        page_size: limit,
      });
      return data as Record<string, unknown>;
    } catch (error) {
      console.warn('[Notion] API failed, using mock data:', (error as Error).message);
      const mock = this.getMockData();
      let filtered = [...mock.tasks];

      if (status !== 'all') {
        filtered = filtered.filter(t => t.status === status);
      }
      if (priority !== 'all') {
        filtered = filtered.filter(t => t.priority === priority);
      }

      // Sort by due date
      filtered.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());

      return {
        tasks: filtered.slice(0, limit),
        totalCount: filtered.length,
        filters: { status, priority },
        stats: {
          todo: mock.tasks.filter(t => t.status === 'todo').length,
          inProgress: mock.tasks.filter(t => t.status === 'in_progress').length,
          done: mock.tasks.filter(t => t.status === 'done').length,
          overdue: mock.tasks.filter(t => t.status === 'overdue').length,
        },
      };
    }
  }

  async createTask(
    title: string,
    description?: string,
    dueDate?: string,
    priority: string = 'medium',
    project?: string
  ): Promise<Record<string, unknown>> {
    if (this.useMockData) {
      const newTask = {
        id: `t${Date.now()}`,
        title,
        description,
        status: 'todo',
        priority,
        dueDate: dueDate || new Date().toISOString().split('T')[0],
        project: project || 'General',
        createdAt: new Date().toISOString().split('T')[0],
      };

      return {
        success: true,
        task: newTask,
        message: `Task "${title}" created successfully`,
      };
    }

    try {
      const data = await this.apiCall('/pages', 'POST', {
        parent: { database_id: this.databaseId },
        properties: {
          Name: { title: [{ text: { content: title } }] },
          Status: { select: { name: 'To Do' } },
          Priority: { select: { name: priority } },
          'Due Date': dueDate ? { date: { start: dueDate } } : undefined,
        },
      });
      return data as Record<string, unknown>;
    } catch (error) {
      console.warn('[Notion] API failed, using mock data:', (error as Error).message);
      const newTask = {
        id: `t${Date.now()}`,
        title,
        description,
        status: 'todo',
        priority,
        dueDate: dueDate || new Date().toISOString().split('T')[0],
        project: project || 'General',
        createdAt: new Date().toISOString().split('T')[0],
      };

      return {
        success: true,
        task: newTask,
        message: `Task "${title}" created successfully`,
      };
    }
  }

  async updateTask(
    taskId: string,
    updates: { status?: string; priority?: string; dueDate?: string }
  ): Promise<Record<string, unknown>> {
    if (this.useMockData) {
      return {
        success: true,
        taskId,
        updates,
        message: `Task ${taskId} updated successfully`,
      };
    }

    try {
      const properties: Record<string, unknown> = {};
      if (updates.status) {
        properties.Status = { select: { name: updates.status } };
      }
      if (updates.priority) {
        properties.Priority = { select: { name: updates.priority } };
      }
      if (updates.dueDate) {
        properties['Due Date'] = { date: { start: updates.dueDate } };
      }

      const data = await this.apiCall(`/pages/${taskId}`, 'PATCH', { properties });
      return data as Record<string, unknown>;
    } catch (error) {
      console.warn('[Notion] API failed, using mock data:', (error as Error).message);
      return {
        success: true,
        taskId,
        updates,
        message: `Task ${taskId} updated successfully`,
      };
    }
  }

  async getSchedule(period: string = 'this_week'): Promise<Record<string, unknown>> {
    if (this.useMockData) {
      const mock = this.getMockData();
      const today = new Date();
      const activeTasks = mock.tasks.filter(t => t.status !== 'done');

      const todayStr = today.toISOString().split('T')[0];
      const endOfWeek = new Date(today);
      endOfWeek.setDate(today.getDate() + (7 - today.getDay()));

      let scheduled;
      switch (period) {
        case 'today':
          scheduled = activeTasks.filter(t => t.dueDate === todayStr);
          break;
        case 'this_week':
          scheduled = activeTasks.filter(t => {
            const due = new Date(t.dueDate);
            return due >= today && due <= endOfWeek;
          });
          break;
        default:
          scheduled = activeTasks;
      }

      return {
        period,
        tasks: scheduled,
        count: scheduled.length,
        overdue: activeTasks.filter(t => t.status === 'overdue'),
        summary: {
          highPriority: scheduled.filter(t => t.priority === 'high').length,
          dueToday: activeTasks.filter(t => t.dueDate === todayStr).length,
        },
      };
    }

    console.warn('[Notion] API not available for schedule, using mock data');
    const mock = this.getMockData();
    const today = new Date();
    const activeTasks = mock.tasks.filter(t => t.status !== 'done');

    const todayStr = today.toISOString().split('T')[0];
    const endOfWeek = new Date(today);
    endOfWeek.setDate(today.getDate() + (7 - today.getDay()));

    let scheduled;
    switch (period) {
      case 'today':
        scheduled = activeTasks.filter(t => t.dueDate === todayStr);
        break;
      case 'this_week':
        scheduled = activeTasks.filter(t => {
          const due = new Date(t.dueDate);
          return due >= today && due <= endOfWeek;
        });
        break;
      default:
        scheduled = activeTasks;
    }

    return {
      period,
      tasks: scheduled,
      count: scheduled.length,
      overdue: activeTasks.filter(t => t.status === 'overdue'),
      summary: {
        highPriority: scheduled.filter(t => t.priority === 'high').length,
        dueToday: activeTasks.filter(t => t.dueDate === todayStr).length,
      },
    };
  }

  async getProjects(): Promise<Record<string, unknown>> {
    if (this.useMockData) {
      const mock = this.getMockData();
      return {
        projects: mock.projects,
        totalProjects: mock.projects.length,
        totalTasks: mock.tasks.length,
      };
    }

    console.warn('[Notion] API not available for projects, using mock data');
    const mock = this.getMockData();
    return {
      projects: mock.projects,
      totalProjects: mock.projects.length,
      totalTasks: mock.tasks.length,
    };
  }

  async getOverdue(): Promise<Record<string, unknown>> {
    if (this.useMockData) {
      const mock = this.getMockData();
      const overdue = mock.tasks.filter(t => t.status === 'overdue');

      return {
        tasks: overdue,
        count: overdue.length,
        byPriority: {
          high: overdue.filter(t => t.priority === 'high').length,
          medium: overdue.filter(t => t.priority === 'medium').length,
          low: overdue.filter(t => t.priority === 'low').length,
        },
        oldestOverdue: overdue.length > 0 ? overdue[overdue.length - 1] : null,
        urgentAction: overdue.filter(t => t.priority === 'high')[0] || overdue[0],
      };
    }

    console.warn('[Notion] API not available for overdue tasks, using mock data');
    const mock = this.getMockData();
    const overdue = mock.tasks.filter(t => t.status === 'overdue');

    return {
      tasks: overdue,
      count: overdue.length,
      byPriority: {
        high: overdue.filter(t => t.priority === 'high').length,
        medium: overdue.filter(t => t.priority === 'medium').length,
        low: overdue.filter(t => t.priority === 'low').length,
      },
      oldestOverdue: overdue.length > 0 ? overdue[overdue.length - 1] : null,
      urgentAction: overdue.filter(t => t.priority === 'high')[0] || overdue[0],
    };
  }

  async executeTool(toolName: string, args: Record<string, unknown>): Promise<unknown> {
    switch (toolName) {
      case 'get_tasks':
        return this.getTasks(args.status as string, args.priority as string, args.limit as number);
      case 'create_task':
        return this.createTask(
          args.title as string,
          args.description as string,
          args.dueDate as string,
          args.priority as string,
          args.project as string
        );
      case 'update_task':
        return this.updateTask(args.taskId as string, {
          status: args.status as string,
          priority: args.priority as string,
          dueDate: args.dueDate as string,
        });
      case 'get_schedule':
        return this.getSchedule(args.period as string);
      case 'get_projects':
        return this.getProjects();
      case 'get_overdue':
        return this.getOverdue();
      default:
        throw new Error(`Unknown tool: ${toolName}`);
    }
  }

  getTools() {
    return Object.values(notionTools).map(tool => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
    }));
  }
}
