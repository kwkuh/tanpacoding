import { NextRequest, NextResponse } from "next/server";
import { readFile, writeFile, mkdir } from "fs/promises";

const GLOBAL_CFG_PATH = "/root/.openclaw/openclaw.json";

function checkAdmin(req: NextRequest) {
  const token = req.headers.get("x-admin-token") || req.cookies.get("ab_admin")?.value;
  return token === process.env.ADMIN_PASSWORD;
}

async function readConfig(path: string): Promise<any> {
  try { return JSON.parse(await readFile(path, "utf-8")); } catch { return null; }
}

async function writeConfig(path: string, cfg: any) {
  cfg.meta = { ...cfg.meta, lastTouchedAt: new Date().toISOString() };
  const dir = path.substring(0, path.lastIndexOf("/"));
  await mkdir(dir, { recursive: true }).catch(() => {});
  await writeFile(path, JSON.stringify(cfg, null, 2), "utf-8");
}

export async function GET(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const action = searchParams.get("action") || "overview";

  try {
    if (action === "overview") {
      const globalConfig = await readConfig(GLOBAL_CFG_PATH);

      // Get agents from openclaw config instead of PG
      const agents = globalConfig?.agents?.list || [];
      const userConfigs: Record<string, any> = {};
      for (const agent of agents) {
        const cfgPath = `/root/.openclaw-${agent.id}/openclaw.json`;
        try {
          const cfg = await readConfig(cfgPath);
          if (cfg) {
            const providers: Record<string, any> = {};
            for (const [pName, pData] of Object.entries(cfg?.models?.providers || {})) {
              const p = pData as any;
              providers[pName] = {
                baseUrl: p.baseUrl || "",
                apiKey: p.apiKey ? p.apiKey.slice(0, 12) + "..." : "not set",
                modelCount: (p.models || []).length,
                models: (p.models || []).map((m: any) => m.id),
              };
            }
            userConfigs[agent.id] = { providers, mode: cfg?.models?.mode || "merge" };
          } else {
            userConfigs[agent.id] = null;
          }
        } catch {
          userConfigs[agent.id] = null;
        }
      }

      const globalProviders: Record<string, any> = {};
      for (const [pName, pData] of Object.entries(globalConfig?.models?.providers || {})) {
        const p = pData as any;
        globalProviders[pName] = {
          baseUrl: p.baseUrl || "",
          apiKey: p.apiKey ? p.apiKey.slice(0, 12) + "..." : "not set",
          apiKeyFull: p.apiKey || "",
          api: p.api || "openai-completions",
          modelCount: (p.models || []).length,
          models: (p.models || []).map((m: any) => ({
            id: m.id, name: m.name, reasoning: m.reasoning || false,
            contextWindow: m.contextWindow, maxTokens: m.maxTokens,
          })),
        };
      }

      const defaultModel = globalConfig?.agents?.defaults?.model?.primary || "not set";

      return NextResponse.json({
        global: { providers: globalProviders, mode: globalConfig?.models?.mode || "merge", configPath: GLOBAL_CFG_PATH, defaultModel },
        users: agents.map((a: any) => ({
          id: a.id,
          agent_name: a.name,
          model: defaultModel,
          openclaw_port: "",
          status: "online",
          config: userConfigs[a.id],
        })),
      });
    }

    if (action === "user-config") {
      const userId = searchParams.get("userId");
      if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 });
      const cfgPath = `/root/.openclaw-${userId}/openclaw.json`;
      try {
        const content = await readFile(cfgPath, "utf-8");
        return NextResponse.json({ config: JSON.parse(content), raw: content, path: cfgPath });
      } catch {
        return NextResponse.json({ config: null, raw: "", path: cfgPath });
      }
    }

    if (action === "global-config") {
      try {
        const content = await readFile(GLOBAL_CFG_PATH, "utf-8");
        return NextResponse.json({ config: JSON.parse(content), raw: content, path: GLOBAL_CFG_PATH });
      } catch {
        return NextResponse.json({ config: null, raw: "", path: GLOBAL_CFG_PATH });
      }
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { action } = body;

  try {
    if (action === "update-provider-key") {
      const { provider, apiKey, baseUrl } = body;
      if (!provider) return NextResponse.json({ error: "provider required" }, { status: 400 });
      const cfg = await readConfig(GLOBAL_CFG_PATH);
      if (!cfg?.models?.providers?.[provider]) return NextResponse.json({ error: `Provider "${provider}" not found` }, { status: 400 });
      if (apiKey !== undefined) cfg.models.providers[provider].apiKey = apiKey;
      if (baseUrl !== undefined) cfg.models.providers[provider].baseUrl = baseUrl;
      await writeConfig(GLOBAL_CFG_PATH, cfg);
      return NextResponse.json({ success: true, message: `Global ${provider} updated` });
    }

    if (action === "update-user-config") {
      const { userId, config } = body;
      if (!userId || !config) return NextResponse.json({ error: "userId and config required" }, { status: 400 });
      const cfgPath = `/root/.openclaw-${userId}/openclaw.json`;
      const parsed = typeof config === "string" ? JSON.parse(config) : config;
      await writeConfig(cfgPath, parsed);
      return NextResponse.json({ success: true, message: "User config updated" });
    }

    if (action === "update-user-provider-key") {
      const { userId, provider, apiKey } = body;
      if (!userId || !provider) return NextResponse.json({ error: "userId and provider required" }, { status: 400 });
      const cfgPath = `/root/.openclaw-${userId}/openclaw.json`;
      const cfg = await readConfig(cfgPath);
      if (!cfg?.models?.providers?.[provider]) return NextResponse.json({ error: `Provider "${provider}" not in user config` }, { status: 400 });
      cfg.models.providers[provider].apiKey = apiKey;
      await writeConfig(cfgPath, cfg);
      return NextResponse.json({ success: true, message: `User ${provider} key updated` });
    }

    if (action === "sync-all-users") {
      const globalCfg = await readConfig(GLOBAL_CFG_PATH);
      const agents = globalCfg?.agents?.list || [];
      let synced = 0, errors = 0;
      for (const agent of agents) {
        const cfgPath = `/root/.openclaw-${agent.id}/openclaw.json`;
        try {
          let userCfg = (await readConfig(cfgPath)) || {};
          userCfg.models = JSON.parse(JSON.stringify(globalCfg.models));
          userCfg.meta = { ...userCfg.meta, syncedFrom: "global" };
          await writeConfig(cfgPath, userCfg);
          synced++;
        } catch { errors++; }
      }
      return NextResponse.json({ success: true, message: `Synced ${synced} users, ${errors} errors` });
    }

    if (action === "sync-user") {
      const { userId } = body;
      if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 });
      const globalCfg = await readConfig(GLOBAL_CFG_PATH);
      const cfgPath = `/root/.openclaw-${userId}/openclaw.json`;
      let userCfg = (await readConfig(cfgPath)) || {};
      userCfg.models = JSON.parse(JSON.stringify(globalCfg.models));
      userCfg.meta = { ...userCfg.meta, syncedFrom: "global" };
      await writeConfig(cfgPath, userCfg);
      return NextResponse.json({ success: true, message: "Config synced from global" });
    }

    if (action === "add-model") {
      const { provider, model } = body;
      if (!provider || !model?.id) return NextResponse.json({ error: "provider and model.id required" }, { status: 400 });
      const cfg = await readConfig(GLOBAL_CFG_PATH);
      if (!cfg?.models?.providers?.[provider]) return NextResponse.json({ error: `Provider "${provider}" not found` }, { status: 400 });
      const existing = cfg.models.providers[provider].models || [];
      if (existing.find((m: any) => m.id === model.id)) return NextResponse.json({ error: `Model "${model.id}" already exists` }, { status: 400 });
      cfg.models.providers[provider].models.push(model);
      await writeConfig(GLOBAL_CFG_PATH, cfg);
      return NextResponse.json({ success: true, message: `Model ${model.id} added` });
    }

    if (action === "remove-model") {
      const { provider, modelId } = body;
      if (!provider || !modelId) return NextResponse.json({ error: "provider and modelId required" }, { status: 400 });
      const cfg = await readConfig(GLOBAL_CFG_PATH);
      if (!cfg?.models?.providers?.[provider]) return NextResponse.json({ error: `Provider "${provider}" not found` }, { status: 400 });
      cfg.models.providers[provider].models = (cfg.models.providers[provider].models || []).filter((m: any) => m.id !== modelId);
      await writeConfig(GLOBAL_CFG_PATH, cfg);
      return NextResponse.json({ success: true, message: `Model ${modelId} removed` });
    }

    if (action === "add-provider") {
      const { name, baseUrl, apiKey, api } = body;
      if (!name || !baseUrl) return NextResponse.json({ error: "name and baseUrl required" }, { status: 400 });
      const cfg = await readConfig(GLOBAL_CFG_PATH) || { models: { mode: "merge", providers: {} } };
      if (!cfg.models) cfg.models = { mode: "merge", providers: {} };
      if (!cfg.models.providers) cfg.models.providers = {};
      if (cfg.models.providers[name]) return NextResponse.json({ error: `Provider "${name}" already exists` }, { status: 400 });
      cfg.models.providers[name] = { baseUrl, apiKey: apiKey || "", api: api || "openai-completions", models: [] };
      await writeConfig(GLOBAL_CFG_PATH, cfg);
      return NextResponse.json({ success: true, message: `Provider ${name} added` });
    }

    if (action === "remove-provider") {
      const { name } = body;
      if (!name) return NextResponse.json({ error: "name required" }, { status: 400 });
      const cfg = await readConfig(GLOBAL_CFG_PATH);
      if (!cfg?.models?.providers?.[name]) return NextResponse.json({ error: `Provider "${name}" not found` }, { status: 400 });
      delete cfg.models.providers[name];
      await writeConfig(GLOBAL_CFG_PATH, cfg);
      return NextResponse.json({ success: true, message: `Provider ${name} removed` });
    }

    if (action === "fetch-models") {
      const { provider } = body;
      if (!provider) return NextResponse.json({ error: "provider required" }, { status: 400 });
      const cfg = await readConfig(GLOBAL_CFG_PATH);
      const prov = cfg?.models?.providers?.[provider];
      if (!prov) return NextResponse.json({ error: `Provider "${provider}" not found` }, { status: 400 });
      try {
        const url = (prov.baseUrl || "").replace(/\/$/, "") + "/models";
        const res = await fetch(url, { headers: { "Authorization": `Bearer ${prov.apiKey}`, "Content-Type": "application/json" } });
        if (!res.ok) return NextResponse.json({ error: `API returned ${res.status}: ${await res.text()}` }, { status: 400 });
        const json = await res.json();
        const models = (json.data || json || []).map((m: any) => ({
          id: m.id,
          name: m.id,
          owned_by: m.owned_by || "",
        }));
        models.sort((a: any, b: any) => a.id.localeCompare(b.id));
        const existingIds = new Set((prov.models || []).map((m: any) => m.id));
        return NextResponse.json({
          success: true,
          total: models.length,
          models,
          alreadyAdded: models.filter((m: any) => existingIds.has(m.id)).map((m: any) => m.id),
        });
      } catch (e: any) {
        return NextResponse.json({ error: `Failed to fetch models: ${e.message}` }, { status: 500 });
      }
    }

    if (action === "bulk-add-models") {
      const { provider, models } = body;
      if (!provider || !models?.length) return NextResponse.json({ error: "provider and models[] required" }, { status: 400 });
      const cfg = await readConfig(GLOBAL_CFG_PATH);
      if (!cfg?.models?.providers?.[provider]) return NextResponse.json({ error: `Provider "${provider}" not found` }, { status: 400 });
      const existing = new Set((cfg.models.providers[provider].models || []).map((m: any) => m.id));
      let added = 0;
      for (const m of models) {
        if (existing.has(m.id)) continue;
        cfg.models.providers[provider].models.push({
          id: m.id,
          name: m.name || m.id,
          reasoning: m.reasoning || false,
          input: m.input || ["text"],
          cost: m.cost || { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
          contextWindow: m.contextWindow || 128000,
          maxTokens: m.maxTokens || 8192,
        });
        existing.add(m.id);
        added++;
      }
      await writeConfig(GLOBAL_CFG_PATH, cfg);
      return NextResponse.json({ success: true, message: `Added ${added} models to ${provider}` });
    }

    if (action === "set-default-model") {
      const { model } = body;
      if (!model) return NextResponse.json({ error: "model required" }, { status: 400 });
      const cfg = await readConfig(GLOBAL_CFG_PATH);
      if (!cfg.agents) cfg.agents = { defaults: {} };
      if (!cfg.agents.defaults) cfg.agents.defaults = {};
      if (!cfg.agents.defaults.model) cfg.agents.defaults.model = {};
      cfg.agents.defaults.model.primary = model;
      const allModels: Record<string, any> = {};
      for (const [pName, pData] of Object.entries(cfg.models?.providers || {})) {
        for (const m of (pData as any).models || []) {
          allModels[`${pName}/${m.id}`] = {};
        }
      }
      cfg.agents.defaults.models = allModels;
      await writeConfig(GLOBAL_CFG_PATH, cfg);
      return NextResponse.json({ success: true, message: `Default model set to ${model}` });
    }

    return NextResponse.json({ error: "Unknown action: " + action }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
