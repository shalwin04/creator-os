# Studio.ai - Development Changelog

This file tracks all updates and progress made during development.

---

## [Unreleased]

### 2025-01-29 - OAuth & Real API Keys

#### Added
- **OAuth System**
  - Google OAuth 2.0 flow (covers YouTube + Drive)
  - Notion integration via internal token
  - RevenueCat API key verification
  - Token store for managing user credentials
  - MCP server hot-reload after OAuth connection

- **Auth Endpoints**
  - `GET /auth/google` - Google OAuth consent screen
  - `GET /auth/google/callback` - Token exchange
  - `POST /auth/google/refresh` - Token refresh
  - `POST /auth/notion/connect` - Notion integration
  - `POST /auth/revenuecat/connect` - RevenueCat verification
  - `POST /auth/:provider/disconnect` - Disconnect
  - `GET /auth/status` - Connection status

#### Fixed
- Recursive fallback bug in all 18 MCP catch blocks
- dotenv loading order (env vars now available before MCP init)
- RevenueCat API endpoints (V1/V2 separation)
- YouTube MCP accepts OAuth access token for authenticated requests

#### Verified
- RevenueCat: Real API connected, returning live data
- Notion: API key verified, user "Studio.ai" connected
- Google: OAuth redirect working with correct scopes
- YouTube: API key working, needs channel ID for channel-specific data

---

### 2025-01-28 - MCP Architecture Complete

#### Added
- **MCP Server Implementations**
  - `RevenueCatMCPServer` - Revenue, MRR, churn, subscribers, LTV
  - `YouTubeMCPServer` - Channel stats, retention, demographics, video analytics
  - `NotionMCPServer` - Tasks, scheduling, projects, overdue tracking
  - `GDriveMCPServer` - File search, storage, folders, duplicates

- **MCP Client**
  - Unified client connecting all MCP servers
  - Convenience methods for common operations
  - Batch tool execution support
  - Auto-initialization from environment variables

- **Updated Agents**
  - All agents now use MCP client for data access
  - Analyst → YouTube MCP
  - Manager → RevenueCat MCP
  - Librarian → Google Drive MCP
  - Producer → Notion MCP

#### Tools Available

**RevenueCat MCP (6 tools)**
| Tool | Description |
|------|-------------|
| `get_mrr` | Monthly recurring revenue |
| `get_subscribers` | Subscriber counts/lists |
| `get_churn` | Churn rate analysis |
| `get_subscriber_info` | Individual subscriber details |
| `get_overview` | Complete revenue overview |

**YouTube MCP (6 tools)**
| Tool | Description |
|------|-------------|
| `get_channel_stats` | Subscribers, views, video count |
| `get_video_analytics` | Recent video performance |
| `get_retention_data` | Watch time and retention |
| `get_demographics` | Audience demographics |
| `get_top_videos` | Best performing content |
| `search_videos` | Search channel videos |

**Notion MCP (6 tools)**
| Tool | Description |
|------|-------------|
| `get_tasks` | Tasks with filtering |
| `create_task` | Create new task |
| `update_task` | Update existing task |
| `get_schedule` | Scheduled tasks |
| `get_projects` | Project list |
| `get_overdue` | Overdue tasks |

**Google Drive MCP (6 tools)**
| Tool | Description |
|------|-------------|
| `search_files` | Search files by name/type |
| `get_recent_files` | Recently modified files |
| `get_file_info` | File details |
| `list_folder` | Folder contents |
| `get_storage_info` | Storage usage |
| `find_duplicates` | Find duplicate files |

---

### 2025-01-28 - Mobile-Backend Integration

#### Added
- Mobile app connected to backend API
- Markdown rendering in chat bubbles
- Connection status indicator
- Offline fallback with mock responses

#### Changed
- Chat screen uses real API with error handling
- Briefing screen fetches from `/api/briefing`
- API client auto-detects platform (iOS/Android)

---

### 2025-01-28 - Backend Complete

#### Added
- Express server with TypeScript
- LangGraph agent system (Simon + 4 specialists)
- Chat API with Claude Sonnet 4
- Briefing and Auth API routes

---

### 2025-01-28 - Frontend Foundation

#### Added
- Expo React Native app
- 3-tab navigation (Briefing, Chat, Settings)
- Custom components (InsightCard, ChatBubble)
- Services and hooks layer

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        MOBILE APP                           │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐                  │
│  │ Briefing │  │   Chat   │  │ Settings │                  │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘                  │
└───────┼─────────────┼─────────────┼─────────────────────────┘
        │             │             │
        ▼             ▼             ▼
┌─────────────────────────────────────────────────────────────┐
│                     EXPRESS API                             │
│  /api/briefing    /api/chat      /auth/:provider           │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│                     LANGGRAPH                               │
│              ┌──────────────┐                               │
│              │    SIMON     │ ◄─── Supervisor               │
│              └──────┬───────┘                               │
│         ┌───────────┼───────────┬───────────┐               │
│         ▼           ▼           ▼           ▼               │
│   ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐      │
│   │ Analyst  │ │ Manager  │ │ Librarian│ │ Producer │      │
│   └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘      │
└────────┼────────────┼────────────┼────────────┼─────────────┘
         │            │            │            │
         ▼            ▼            ▼            ▼
┌─────────────────────────────────────────────────────────────┐
│                     MCP CLIENT                              │
└────────┬────────────┬────────────┬────────────┬─────────────┘
         │            │            │            │
         ▼            ▼            ▼            ▼
┌─────────────────────────────────────────────────────────────┐
│                    MCP SERVERS                              │
│  ┌─────────┐  ┌───────────┐  ┌─────────┐  ┌────────┐       │
│  │ YouTube │  │RevenueCat │  │  GDrive │  │ Notion │       │
│  │  MCP    │  │   MCP     │  │   MCP   │  │  MCP   │       │
│  └─────────┘  └───────────┘  └─────────┘  └────────┘       │
└─────────────────────────────────────────────────────────────┘
```

---

## File Structure

```
creator-os/
├── mobile/                          # React Native Expo App
│   ├── app/(tabs)/                  # Tab screens
│   ├── components/                  # UI components
│   ├── services/                    # API client
│   └── hooks/                       # Custom hooks
│
├── server/                          # Express + LangGraph Backend
│   ├── src/
│   │   ├── index.ts                 # Express entry
│   │   ├── routes/                  # API routes
│   │   ├── graph/                   # LangGraph
│   │   │   ├── supervisor.ts        # Simon
│   │   │   └── agents/              # Specialist agents
│   │   └── mcp/                     # MCP Layer ← NEW
│   │       ├── client.ts            # Unified MCP client
│   │       ├── index.ts             # Exports
│   │       └── servers/
│   │           ├── revenuecat.ts    # RevenueCat MCP
│   │           ├── youtube.ts       # YouTube MCP
│   │           ├── notion.ts        # Notion MCP
│   │           └── gdrive.ts        # Google Drive MCP
│   └── package.json
│
├── PROJECT_OVERVIEW.md
└── CHANGELOG.md
```

---

## Quick Stats

- **MCP Servers:** 4 (RevenueCat, YouTube, Notion, GDrive)
- **MCP Tools:** 24 total
- **LangGraph Agents:** 5 (Simon + 4 specialists)
- **API Endpoints:** 6
- **Mobile Screens:** 3

---

## Next Steps

1. **Add real API keys** - Connect to actual RevenueCat, YouTube, etc.
2. **Implement OAuth flows** - Real authentication for each service
3. **Add database** - Persist conversations and user preferences
4. **Push notifications** - Morning Report feature
5. **Polish UI** - Loading states, error handling, onboarding
