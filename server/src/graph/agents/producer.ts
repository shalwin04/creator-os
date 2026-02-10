import { AIMessage } from '@langchain/core/messages';
import { StudioStateType } from '../state.js';
import { mcpClient } from '../../mcp/index.js';

/**
 * Producer Agent - Handles tasks and scheduling via MCP (Notion)
 *
 * Tools available:
 * - get_tasks: Get tasks with filtering
 * - create_task: Create new task
 * - update_task: Update existing task
 * - get_schedule: Get scheduled tasks
 * - get_projects: List projects
 * - get_overdue: Get overdue tasks
 */
export async function producerNode(state: StudioStateType): Promise<Partial<StudioStateType>> {
  const lastMessage = state.messages[state.messages.length - 1];
  const query = typeof lastMessage?.content === 'string' ? lastMessage.content.toLowerCase() : '';

  console.log('[Producer Agent] Processing query:', query.substring(0, 50));

  let taskData: Record<string, unknown> = {};
  let summary = '';

  try {
    if (query.includes('overdue') || query.includes('late') || query.includes('missed') || query.includes('behind')) {
      // Get overdue tasks
      const result = await mcpClient.getOverdueTasks();
      if (result.success) {
        taskData = result.data as Record<string, unknown>;
        const data = taskData as {
          count: number;
          tasks: Array<{ title: string; dueDate: string; priority: string }>;
          byPriority: { high: number; medium: number; low: number };
          urgentAction: { title: string } | null;
        };
        summary = `${data.count} overdue tasks (${data.byPriority?.high || 0} high priority). Most urgent: "${data.urgentAction?.title || 'None'}".`;
        if (data.count > 0) {
          const taskList = data.tasks?.slice(0, 3).map(t => `"${t.title}" (${t.priority})`).join(', ');
          summary += ` Tasks: ${taskList}`;
        }
      }
    } else if (query.includes('today') || query.includes('urgent') || query.includes('now')) {
      // Get today's schedule
      const result = await mcpClient.getSchedule('today');
      if (result.success) {
        taskData = result.data as Record<string, unknown>;
        const data = taskData as {
          tasks: Array<{ title: string; priority: string }>;
          count: number;
          summary: { highPriority: number; dueToday: number };
          overdue: Array<{ title: string }>;
        };
        summary = `Today: ${data.count} tasks due. ${data.summary?.highPriority || 0} high priority. ${data.overdue?.length || 0} overdue items need attention.`;
        if (data.tasks?.length > 0) {
          summary += ` Focus on: "${data.tasks[0].title}".`;
        }
      }
    } else if (query.includes('schedule') || query.includes('week') || query.includes('calendar') || query.includes('upcoming')) {
      // Get weekly schedule
      const result = await mcpClient.getSchedule('this_week');
      if (result.success) {
        taskData = result.data as Record<string, unknown>;
        const data = taskData as {
          tasks: Array<{ title: string; dueDate: string; priority: string }>;
          count: number;
          overdue: Array<{ title: string }>;
        };
        summary = `This week: ${data.count} tasks scheduled. ${data.overdue?.length || 0} overdue.`;
        if (data.tasks?.length > 0) {
          const upcoming = data.tasks.slice(0, 3).map(t => `"${t.title}" (${t.dueDate})`).join(', ');
          summary += ` Coming up: ${upcoming}`;
        }
      }
    } else if (query.includes('project') || query.includes('category')) {
      // Get projects
      const result = await mcpClient.executeTool('notion', 'get_projects', {});
      if (result.success) {
        taskData = result.data as Record<string, unknown>;
        const data = taskData as {
          projects: Array<{ name: string; taskCount: number }>;
          totalProjects: number;
          totalTasks: number;
        };
        summary = `${data.totalProjects} projects with ${data.totalTasks} total tasks. `;
        const projectList = data.projects?.slice(0, 4).map(p => `${p.name} (${p.taskCount})`).join(', ');
        summary += `Projects: ${projectList}`;
      }
    } else if (query.includes('high priority') || query.includes('important') || query.includes('critical')) {
      // Get high priority tasks
      const result = await mcpClient.getTasks('all', 'high');
      if (result.success) {
        taskData = result.data as Record<string, unknown>;
        const data = taskData as {
          tasks: Array<{ title: string; status: string; dueDate: string }>;
          totalCount: number;
        };
        summary = `${data.totalCount} high priority tasks. `;
        if (data.tasks?.length > 0) {
          const taskList = data.tasks.slice(0, 3).map(t => `"${t.title}" (${t.status})`).join(', ');
          summary += `Tasks: ${taskList}`;
        }
      }
    } else if (query.includes('create') || query.includes('add') || query.includes('new task')) {
      // For task creation, we'd need to extract title - for now, prompt for more info
      summary = 'To create a task, please tell me: the task title, due date (optional), and priority (high/medium/low). Example: "Create task: Edit video, due Friday, high priority"';
      taskData = { action: 'create_prompt' };
    } else {
      // General task overview
      const result = await mcpClient.executeTool('notion', 'get_tasks', { status: 'all', priority: 'all', limit: 20 });
      if (result.success) {
        taskData = result.data as Record<string, unknown>;
        const data = taskData as {
          tasks: Array<{ title: string; status: string; priority: string }>;
          totalCount: number;
          stats: { todo: number; inProgress: number; done: number; overdue: number };
        };
        summary = `Task overview: ${data.totalCount} total - ${data.stats?.overdue || 0} overdue, ${data.stats?.inProgress || 0} in progress, ${data.stats?.todo || 0} to-do.`;

        // Find most urgent
        const urgent = data.tasks?.find(t => t.status === 'overdue' || (t.priority === 'high' && t.status !== 'done'));
        if (urgent) {
          summary += ` Most urgent: "${urgent.title}".`;
        }
      }
    }
  } catch (error) {
    console.error('[Producer Agent] MCP error:', error);
    summary = 'Unable to fetch task data. Please try again.';
  }

  return {
    context: {
      ...state.context,
      tasks: taskData,
      taskSummary: summary,
    },
    nextStep: 'synthesizer',
    messages: [new AIMessage({
      content: `[Producer] ${summary}`,
      additional_kwargs: { agent: 'Producer' },
    })],
  };
}
