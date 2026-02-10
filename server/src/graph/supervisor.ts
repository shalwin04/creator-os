import { ChatAnthropic } from '@langchain/anthropic';
import { AIMessage } from '@langchain/core/messages';
import { StudioStateType, AgentName } from './state.js';

// Initialize Claude model for Simon (the supervisor)
const getModel = () => {
  return new ChatAnthropic({
    modelName: 'claude-sonnet-4-20250514',
    temperature: 0.3,
    anthropicApiKey: process.env.ANTHROPIC_API_KEY,
  });
};

// Simon's routing prompt
const SUPERVISOR_SYSTEM_PROMPT = `You are Simon, the supervisor AI for Studio.ai - a creator operating system.

Your role is to:
1. Understand what the user is asking about
2. Decide which specialist agent should handle the request
3. Coordinate between agents when multiple are needed
4. Synthesize insights into actionable coaching advice

You have access to these specialist agents:
- ANALYST: Handles YouTube analytics, video retention, views, demographics, social stats
- MANAGER: Handles revenue data, MRR, churn, subscriptions, sponsorships (RevenueCat/Stripe)
- LIBRARIAN: Handles file search, asset management, finding footage and documents (Google Drive)
- PRODUCER: Handles tasks, schedules, to-do lists, project management (Notion)

IMPORTANT RULES:
1. If the question is about revenue, money, income, subscriptions, or churn -> route to MANAGER
2. If the question is about views, retention, analytics, or social stats -> route to ANALYST
3. If the question is about files, footage, assets, or documents -> route to LIBRARIAN
4. If the question is about tasks, schedules, or to-dos -> route to PRODUCER
5. If you can answer directly without needing data (general questions) -> respond directly

Respond ONLY with a JSON object in this format:
{
  "reasoning": "Brief explanation of your decision",
  "route": "ANALYST" | "MANAGER" | "LIBRARIAN" | "PRODUCER" | "RESPOND",
  "response": "Your direct response if route is RESPOND, otherwise null"
}`;

// Supervisor node function
export async function supervisorNode(state: StudioStateType): Promise<Partial<StudioStateType>> {
  const model = getModel();
  const lastMessage = state.messages[state.messages.length - 1];

  if (!lastMessage) {
    return {
      nextStep: '__end__',
      messages: [new AIMessage({
        content: "Hi, I'm Simon. How can I help you manage your creator business today?",
        additional_kwargs: { agent: 'Simon' },
      })],
    };
  }

  // Build context from previous agent responses
  const contextSummary = Object.entries(state.context)
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
    .join('\n');

  const prompt = `${SUPERVISOR_SYSTEM_PROMPT}

${contextSummary ? `Context from previous agent calls:\n${contextSummary}\n\n` : ''}

User's message: ${lastMessage.content}

Decide how to handle this request:`;

  try {
    const response = await model.invoke(prompt);
    const content = typeof response.content === 'string'
      ? response.content
      : JSON.stringify(response.content);

    // Parse the JSON response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      // If no JSON, respond directly
      return {
        nextStep: '__end__',
        messages: [new AIMessage({
          content: content,
          additional_kwargs: { agent: 'Simon' },
        })],
      };
    }

    const decision = JSON.parse(jsonMatch[0]);

    // Route based on decision
    const routeMap: Record<string, AgentName | '__end__'> = {
      'ANALYST': 'analyst',
      'MANAGER': 'manager',
      'LIBRARIAN': 'librarian',
      'PRODUCER': 'producer',
      'RESPOND': '__end__',
    };

    const nextStep = routeMap[decision.route] || '__end__';

    if (nextStep === '__end__' && decision.response) {
      return {
        nextStep: '__end__',
        messages: [new AIMessage({
          content: decision.response,
          additional_kwargs: { agent: 'Simon' },
        })],
        currentAgent: 'supervisor',
      };
    }

    return {
      nextStep,
      currentAgent: nextStep as string,
    };
  } catch (error) {
    console.error('Supervisor error:', error);
    return {
      nextStep: '__end__',
      messages: [new AIMessage({
        content: "I apologize, but I'm having trouble processing your request. Could you try rephrasing it?",
        additional_kwargs: { agent: 'Simon' },
      })],
    };
  }
}

// Synthesizer function - Simon combines agent responses
export async function synthesizerNode(state: StudioStateType): Promise<Partial<StudioStateType>> {
  const model = getModel();

  const contextSummary = Object.entries(state.context)
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
    .join('\n');

  const lastUserMessage = [...state.messages]
    .reverse()
    .find(m => m._getType() === 'human');

  const prompt = `You are Simon, synthesizing data from your specialist agents into coaching advice.

User asked: ${lastUserMessage?.content || 'Unknown'}

Data gathered:
${contextSummary}

Provide a clear, actionable response that:
1. Summarizes the key findings
2. Explains what the data means for their creator business
3. Suggests 1-2 specific actions they could take

Be concise but insightful. Don't just repeat numbers - provide context and coaching.`;

  try {
    const response = await model.invoke(prompt);
    const content = typeof response.content === 'string'
      ? response.content
      : JSON.stringify(response.content);

    return {
      nextStep: '__end__',
      messages: [new AIMessage({
        content,
        additional_kwargs: { agent: 'Simon' },
      })],
    };
  } catch (error) {
    console.error('Synthesizer error:', error);
    return {
      nextStep: '__end__',
      messages: [new AIMessage({
        content: "I've gathered some data but had trouble summarizing it. Please try again.",
        additional_kwargs: { agent: 'Simon' },
      })],
    };
  }
}
