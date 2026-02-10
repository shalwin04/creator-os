import { StateGraph, END } from '@langchain/langgraph';
import { StudioState, StudioStateType } from './state.js';
import { supervisorNode, synthesizerNode } from './supervisor.js';
import { analystNode } from './agents/analyst.js';
import { managerNode } from './agents/manager.js';
import { librarianNode } from './agents/librarian.js';
import { producerNode } from './agents/producer.js';

// Create the Studio.ai graph
function createStudioGraph() {
  const workflow = new StateGraph(StudioState)
    // Add all nodes
    .addNode('supervisor', supervisorNode)
    .addNode('analyst', analystNode)
    .addNode('manager', managerNode)
    .addNode('librarian', librarianNode)
    .addNode('producer', producerNode)
    .addNode('synthesizer', synthesizerNode)

    // Set entry point
    .addEdge('__start__', 'supervisor')

    // Add conditional edges from supervisor
    .addConditionalEdges(
      'supervisor',
      (state: StudioStateType) => state.nextStep,
      {
        'analyst': 'analyst',
        'manager': 'manager',
        'librarian': 'librarian',
        'producer': 'producer',
        '__end__': END,
      }
    )

    // Agents route to synthesizer
    .addEdge('analyst', 'synthesizer')
    .addEdge('manager', 'synthesizer')
    .addEdge('librarian', 'synthesizer')
    .addEdge('producer', 'synthesizer')

    // Synthesizer ends the graph
    .addEdge('synthesizer', END);

  return workflow.compile();
}

// Export the compiled graph
export const studioGraph = createStudioGraph();

// Helper function to run the graph
export async function runStudioGraph(
  message: string,
  userId?: string,
  conversationId?: string
): Promise<{
  response: string;
  agent: string;
  context: Record<string, unknown>;
}> {
  const { HumanMessage } = await import('@langchain/core/messages');

  const initialState = {
    messages: [new HumanMessage(message)],
    userId: userId || 'demo-user',
    conversationId: conversationId || `conv-${Date.now()}`,
    currentAgent: 'supervisor',
    nextStep: 'supervisor',
    context: {},
  };

  try {
    const result = await studioGraph.invoke(initialState);

    // Get the last AI message
    const lastMessage = result.messages[result.messages.length - 1];
    const content = typeof lastMessage.content === 'string'
      ? lastMessage.content
      : JSON.stringify(lastMessage.content);

    const agentValue = lastMessage.additional_kwargs?.agent;
    const agent = typeof agentValue === 'string' ? agentValue : 'Simon';

    return {
      response: content,
      agent,
      context: result.context as Record<string, unknown>,
    };
  } catch (error) {
    console.error('Graph execution error:', error);
    throw error;
  }
}

export { StudioState } from './state.js';
export type { StudioStateType } from './state.js';
