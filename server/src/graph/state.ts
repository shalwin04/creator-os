import { Annotation } from '@langchain/langgraph';
import { BaseMessage, HumanMessage, AIMessage } from '@langchain/core/messages';

// Define the state schema for the Studio.ai graph
export const StudioState = Annotation.Root({
  // Conversation messages
  messages: Annotation<BaseMessage[]>({
    reducer: (current, update) => [...current, ...update],
    default: () => [],
  }),

  // Current agent handling the request
  currentAgent: Annotation<string>({
    reducer: (_, update) => update,
    default: () => 'supervisor',
  }),

  // Next step in the graph
  nextStep: Annotation<string>({
    reducer: (_, update) => update,
    default: () => 'supervisor',
  }),

  // Context data gathered by agents
  context: Annotation<Record<string, unknown>>({
    reducer: (current, update) => ({ ...current, ...update }),
    default: () => ({}),
  }),

  // User ID for personalized data
  userId: Annotation<string>({
    reducer: (_, update) => update,
    default: () => '',
  }),

  // Conversation ID for continuity
  conversationId: Annotation<string>({
    reducer: (_, update) => update,
    default: () => '',
  }),
});

export type StudioStateType = typeof StudioState.State;

// Agent types
export type AgentName = 'supervisor' | 'analyst' | 'manager' | 'librarian' | 'producer';

// Helper to create messages
export const createHumanMessage = (content: string): HumanMessage => {
  return new HumanMessage(content);
};

export const createAIMessage = (content: string, agent?: string): AIMessage => {
  return new AIMessage({
    content,
    additional_kwargs: agent ? { agent } : {},
  });
};
