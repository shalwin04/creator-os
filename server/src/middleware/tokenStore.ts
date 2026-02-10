/**
 * Token Store - Manages OAuth tokens for connected services
 *
 * In production, replace this with a database (Supabase/PostgreSQL).
 * For the hackathon, we use in-memory storage.
 */

interface OAuthTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number; // Unix timestamp
  scope?: string;
  tokenType?: string;
}

interface UserConnections {
  google?: OAuthTokens;
  notion?: OAuthTokens;
  revenuecat?: { apiKey: string };
}

// In-memory token store (per user)
const store = new Map<string, UserConnections>();

export const tokenStore = {
  // Get tokens for a user and provider
  getTokens(userId: string, provider: keyof UserConnections): OAuthTokens | { apiKey: string } | undefined {
    return store.get(userId)?.[provider];
  },

  // Save tokens for a user and provider
  setTokens(userId: string, provider: keyof UserConnections, tokens: OAuthTokens | { apiKey: string }): void {
    if (!store.has(userId)) {
      store.set(userId, {});
    }
    const connections = store.get(userId)!;
    (connections as Record<string, unknown>)[provider] = tokens;
    console.log(`[TokenStore] Saved ${provider} tokens for user ${userId}`);
  },

  // Remove tokens for a provider
  removeTokens(userId: string, provider: keyof UserConnections): void {
    const connections = store.get(userId);
    if (connections) {
      delete connections[provider];
      console.log(`[TokenStore] Removed ${provider} tokens for user ${userId}`);
    }
  },

  // Check if a provider is connected
  isConnected(userId: string, provider: keyof UserConnections): boolean {
    const tokens = this.getTokens(userId, provider);
    if (!tokens) return false;

    // Check if access token has expired
    if ('accessToken' in tokens && tokens.expiresAt) {
      return Date.now() < tokens.expiresAt;
    }

    return true;
  },

  // Get all connected providers for a user
  getConnections(userId: string): string[] {
    const connections = store.get(userId);
    if (!connections) return [];
    return Object.keys(connections).filter(key =>
      this.isConnected(userId, key as keyof UserConnections)
    );
  },

  // Get the Google access token (for YouTube + Drive)
  getGoogleAccessToken(userId: string): string | undefined {
    const tokens = this.getTokens(userId, 'google') as OAuthTokens | undefined;
    return tokens?.accessToken;
  },

  // Get the Notion access token
  getNotionAccessToken(userId: string): string | undefined {
    const tokens = this.getTokens(userId, 'notion') as OAuthTokens | undefined;
    return tokens?.accessToken;
  },
};

export type { OAuthTokens, UserConnections };
