import { createClient } from "npm:@supabase/supabase-js@2";

const MODEL = "gemini-3.5-flash-lite";
const BASE = "https://generativelanguage.googleapis.com/v1beta/models/";

const cors = {
  "Access-Control-Allow-Origin": "https://qqwe241200-afk.github.io",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: cors,
  });
}

Deno.serve(async (req: Request) => {
  const key = Deno.env.get("GEMINI_API_KEY")?.trim();

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: cors });
  }

  if (req.method === "GET") {
    return json({
      success: true,
      message: "TEPS 288 AI server ready",
      keyConfigured: Boolean(key),
    });
  }

  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const anon = Deno.env.get("SUPABASE_ANON_KEY");
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const allowed = Deno.env.get("ALLOWED_USER_ID")?.trim();

    if (!key || !url || !anon || !service || !allowed) {
      return json({ error: "Server configuration missing" }, 503);
    }

    const auth = req.headers.get("Authorization") || "";

    if (!auth.startsWith("Bearer ")) {
      return json({ error: "Login required" }, 401);
    }

    const client = createClient(url, anon);
    const { data, error } = await client.auth.getUser(auth.slice(7));

    if (error || !data.user) {
      return json({ error: "Invalid session" }, 401);
    }

    if (data.user.id !== allowed) {
      return json({ error: "Access denied" }, 403);
    }

    const raw = await req.text();

    if (raw.length > 16000) {
      return json({ error: "Input too large" }, 413);
    }

    let body;

    try {
      body = JSON.parse(raw);
    } catch {
      return json({ error: "Invalid JSON" }, 400);
    }

    const message = body?.message;

    if (typeof message !== "string" || !message.trim()) {
      return json({ error: "Message required" }, 400);
    }

    const admin = createClient(url, service);

    const { data: reserved, error: limitError } =
      await admin.rpc("teps_ai_reserve_request", {
        p_user_id: data.user.id,
      });

    if (limitError) {
      return json({ error: "Usage check failed" }, 503);
    }

    if (reserved !== true) {
      return json({ error: "Daily limit reached: 50" }, 429);
    }

    const contents = [{
      role: "user",
      parts: [{
        text: `
You are the personal English teacher for TEPS 288 AI.

Learning goals:
- NEW TEPS 288.
- CEFR B1 conversational English.

Teaching requirements:
- Explain difficult concepts in Korean.
- Correct English sentences kindly.
- Provide natural English alternatives.
- Teach vocabulary, grammar, listening and reading.
- Generate original TEPS-style practice questions.
- Adapt to a Korean beginner.
- Support daily life, travel, workplace, nursing,
  occupational health counseling, graduate school
  and academic English.
- Use fictional health counseling cases only.
- Never fabricate academic references.
- Do not claim official TEPS scores or certified CEFR levels.

Student request:
${message}
        `,
      }],
    }];

    const headers = {
      "Content-Type": "application/json",
      "x-goog-api-key": key,
    };

    const countResponse = await fetch(
      BASE + MODEL + ":countTokens",
      {
        method: "POST",
        headers,
        body: JSON.stringify({ contents }),
        signal: AbortSignal.timeout(15000),
      },
    );

    if (!countResponse.ok) {
      return json({
        error: "Gemini token check failed",
        providerStatus: countResponse.status,
      }, countResponse.status === 429 ? 429 : 502);
    }

    const count = await countResponse.json();

    if (!Number.isInteger(count.totalTokens)) {
      return json({ error: "Token count unavailable" }, 502);
    }

    if (count.totalTokens > 2048) {
      return json({ error: "Input token limit exceeded" }, 413);
    }

    const response = await fetch(
      BASE + MODEL + ":generateContent",
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          contents,
          generationConfig: {
            maxOutputTokens: 1024,
            temperature: 0.5,
          },
        }),
        signal: AbortSignal.timeout(30000),
      },
    );

    if (!response.ok) {
      return json({
        error: "Gemini request failed",
        providerStatus: response.status,
      }, response.status === 429 ? 429 : 502);
    }

    const result = await response.json();

    const reply = result.candidates?.[0]?.content?.parts
      ?.filter((p: { thought?: boolean }) => !p.thought)
      ?.map((p: { text?: string }) => p.text || "")
      ?.join("") || "";

    if (!reply.trim()) {
      return json({ error: "No AI response" }, 502);
    }

    return json({
      success: true,
      model: MODEL,
      reply,
    });

  } catch {
    return json({ error: "Server request failed" }, 500);
  }
});
