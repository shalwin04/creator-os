import { Router, Request, Response } from 'express';
import { tokenStore } from '../middleware/tokenStore.js';
import { mcpClient } from '../mcp/index.js';

export const authRouter = Router();

// ─── Config ──────────────────────────────────────────────
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || '';
const NOTION_API_KEY = process.env.NOTION_API_KEY || '';
const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const MOBILE_REDIRECT = 'studioai://auth'; // deep link back to app

// Google OAuth scopes (YouTube read + Drive read)
const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/youtube.readonly',
  'https://www.googleapis.com/auth/yt-analytics.readonly',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/userinfo.email',
].join(' ');

// ─── Google OAuth (covers YouTube + Drive) ───────────────

// Step 1: Redirect user to Google consent screen
authRouter.get('/google', (_req: Request, res: Response) => {
  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: `${BASE_URL}/auth/google/callback`,
    response_type: 'code',
    scope: GOOGLE_SCOPES,
    access_type: 'offline',
    prompt: 'consent',
    state: 'demo-user', // In production, use a JWT or session token
  });

  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  console.log('[Auth] Redirecting to Google OAuth');
  res.redirect(authUrl);
});

// Step 2: Handle Google callback, exchange code for tokens
authRouter.get('/google/callback', async (req: Request, res: Response) => {
  try {
    const { code, state } = req.query;
    const userId = (state as string) || 'demo-user';

    if (!code) {
      res.status(400).json({ error: 'No authorization code provided' });
      return;
    }

    // Exchange code for tokens
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: code as string,
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri: `${BASE_URL}/auth/google/callback`,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenResponse.ok) {
      const err = await tokenResponse.text();
      console.error('[Auth] Google token exchange failed:', err);
      res.status(400).json({ error: 'Token exchange failed' });
      return;
    }

    const tokens = await tokenResponse.json() as {
      access_token: string;
      refresh_token?: string;
      expires_in: number;
      scope: string;
      token_type: string;
    };

    // Store tokens
    tokenStore.setTokens(userId, 'google', {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      expiresAt: Date.now() + tokens.expires_in * 1000,
      scope: tokens.scope,
      tokenType: tokens.token_type,
    });

    console.log('[Auth] Google connected for user', userId);

    // Refresh MCP servers with new OAuth tokens
    mcpClient.refreshWithTokens(userId);

    // Return success page that can redirect mobile app
    res.send(`
      <html><body style="font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0">
        <div style="text-align:center">
          <h2>Connected to Google</h2>
          <p>YouTube and Google Drive are now linked to Studio.ai</p>
          <p style="color:#666">You can close this window.</p>
          <script>
            try { window.location.href = '${MOBILE_REDIRECT}?provider=google&success=true'; } catch(e) {}
          </script>
        </div>
      </body></html>
    `);
  } catch (error) {
    console.error('[Auth] Google callback error:', error);
    res.status(500).json({ error: 'Authentication failed' });
  }
});

// Refresh Google access token
authRouter.post('/google/refresh', async (req: Request, res: Response) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || 'demo-user';
    const tokens = tokenStore.getTokens(userId, 'google') as { refreshToken?: string } | undefined;

    if (!tokens?.refreshToken) {
      res.status(401).json({ error: 'No refresh token available' });
      return;
    }

    const refreshResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        refresh_token: tokens.refreshToken,
        grant_type: 'refresh_token',
      }),
    });

    if (!refreshResponse.ok) {
      res.status(400).json({ error: 'Token refresh failed' });
      return;
    }

    const newTokens = await refreshResponse.json() as {
      access_token: string;
      expires_in: number;
    };

    tokenStore.setTokens(userId, 'google', {
      accessToken: newTokens.access_token,
      refreshToken: tokens.refreshToken,
      expiresAt: Date.now() + newTokens.expires_in * 1000,
    });

    res.json({ success: true, message: 'Token refreshed' });
  } catch (error) {
    console.error('[Auth] Google refresh error:', error);
    res.status(500).json({ error: 'Refresh failed' });
  }
});

// ─── Notion OAuth ────────────────────────────────────────

// Notion uses internal integration tokens (simpler than full OAuth)
// For the hackathon, we store the integration token directly.
// Full OAuth would use: https://api.notion.com/v1/oauth/authorize

authRouter.post('/notion/connect', async (req: Request, res: Response) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || 'demo-user';
    const databaseId = req.body?.databaseId;

    // Verify the token works by listing the user
    const verifyResponse = await fetch('https://api.notion.com/v1/users/me', {
      headers: {
        'Authorization': `Bearer ${NOTION_API_KEY}`,
        'Notion-Version': '2022-06-28',
      },
    });

    if (!verifyResponse.ok) {
      res.status(400).json({ error: 'Invalid Notion API key' });
      return;
    }

    const userData = await verifyResponse.json() as { name?: string };

    tokenStore.setTokens(userId, 'notion', {
      accessToken: NOTION_API_KEY,
    });

    // Store database ID in env if provided
    if (databaseId) {
      process.env.NOTION_DATABASE_ID = databaseId;
    }

    console.log('[Auth] Notion connected for user', userId, '- Name:', userData.name);

    res.json({
      success: true,
      provider: 'notion',
      user: userData.name,
      message: 'Notion connected successfully',
    });
  } catch (error) {
    console.error('[Auth] Notion connect error:', error);
    res.status(500).json({ error: 'Notion connection failed' });
  }
});

// ─── RevenueCat (API key, no OAuth needed) ───────────────

authRouter.post('/revenuecat/connect', async (req: Request, res: Response) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || 'demo-user';
    const apiKey = process.env.REVENUECAT_API_KEY || '';
    const projectId = process.env.REVENUECAT_PROJECT_ID || '';

    // Verify key by hitting the overview endpoint
    const verifyResponse = await fetch(
      `https://api.revenuecat.com/v2/projects/${projectId}/metrics/overview`,
      {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
      }
    );

    tokenStore.setTokens(userId, 'revenuecat', { apiKey });

    if (verifyResponse.ok) {
      console.log('[Auth] RevenueCat connected and verified for user', userId);
      res.json({ success: true, provider: 'revenuecat', verified: true });
    } else {
      console.log('[Auth] RevenueCat connected (key stored, verification pending) for user', userId);
      res.json({ success: true, provider: 'revenuecat', verified: false, message: 'Key stored but API returned ' + verifyResponse.status });
    }
  } catch (error) {
    console.error('[Auth] RevenueCat connect error:', error);
    res.status(500).json({ error: 'RevenueCat connection failed' });
  }
});

// ─── Disconnect ──────────────────────────────────────────

authRouter.post('/:provider/disconnect', (req: Request, res: Response) => {
  const provider = req.params.provider as string;
  const userId = (req.headers['x-user-id'] as string) || 'demo-user';

  const providerMap: Record<string, 'google' | 'notion' | 'revenuecat'> = {
    google: 'google',
    youtube: 'google', // YouTube uses Google OAuth
    drive: 'google',   // Drive uses Google OAuth
    notion: 'notion',
    revenuecat: 'revenuecat',
  };

  const storeKey = providerMap[provider];
  if (!storeKey) {
    res.status(400).json({ error: `Unknown provider: ${provider}` });
    return;
  }

  tokenStore.removeTokens(userId, storeKey);
  res.json({ success: true, provider, message: `Disconnected from ${provider}` });
});

// ─── Status ──────────────────────────────────────────────

authRouter.get('/status', (req: Request, res: Response) => {
  const userId = (req.headers['x-user-id'] as string) || 'demo-user';
  const connections = tokenStore.getConnections(userId);

  res.json({
    userId,
    connections,
    providers: {
      google: tokenStore.isConnected(userId, 'google'),
      notion: tokenStore.isConnected(userId, 'notion'),
      revenuecat: tokenStore.isConnected(userId, 'revenuecat'),
    },
  });
});
