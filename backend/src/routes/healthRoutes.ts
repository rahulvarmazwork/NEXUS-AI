import type express from 'express';
import {
  AI_PROVIDER,
  ALLOW_PAID_CLOUD_AI,
  OLLAMA_BASE_URL,
  OLLAMA_MODEL,
  checkOllamaReachable,
} from '../../../ai-engine/llm/ollamaClient.ts';

export function mountHealthRoutes(app: express.Express) {
  app.get('/api/v1/health', async (_req, res) => {
    const ollamaReachable = await checkOllamaReachable();
    res.json({
      status: 'ok',
      service: 'nexus-ai-api',
      zeroCostMode: true,
      paidCloudAiAllowed: ALLOW_PAID_CLOUD_AI,
      aiProvider: ollamaReachable ? `ollama (${OLLAMA_MODEL})` : 'local-deterministic-fallback',
      ollamaReachable,
      databaseMode: process.env.PGHOST || process.env.DATABASE_URL ? 'postgresql-configured' : 'local-sqlite-auth-db',
      as_of: new Date().toISOString(),
    });
  });

  app.get('/api/v1/infra/status', async (_req, res) => {
    const ollamaReachable = await checkOllamaReachable();
    res.json({
      zero_cost_enforced: true,
      monthly_budget_target_inr: 0,
      billing_lock_enabled: !ALLOW_PAID_CLOUD_AI,
      cloud_sql_removed: true,
      firebase_removed: true,
      ai: {
        configured_provider: AI_PROVIDER,
        ollama_url: OLLAMA_BASE_URL,
        ollama_model: OLLAMA_MODEL,
        ollama_reachable: ollamaReachable,
        active_mode: ollamaReachable ? 'ollama-local' : 'local-deterministic-fallback',
      },
      database: {
        schema_sql_path: 'database/schemas/schema.sql',
        docker_compose_path: 'docker-compose.yml',
        cloud_sql_dependency: false,
      },
    });
  });
}
