import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const DAILY_LIMIT = 40;
const GEMINI_MODEL = "gemini-flash-latest";

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Not authenticated." }, 401);

    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) return json({ error: "Not authenticated." }, 401);
    const userId = userData.user.id;

    const body = await req.json().catch(() => ({}));
    const message = body?.message;
    let conversationId = body?.conversation_id;
    if (!message || !String(message).trim()) return json({ error: "Empty message." }, 400);

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // create a conversation if none supplied; title it from the first message
    if (!conversationId) {
      const title = String(message).trim().slice(0, 40) || "New chat";
      const { data: convo, error: cErr } = await admin
        .from("chat_conversations")
        .insert({ user_id: userId, title })
        .select()
        .single();
      if (cErr) return json({ error: "Could not start conversation: " + cErr.message }, 500);
      conversationId = convo.id;
    }

    // daily rate limit (per user, across all conversations)
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const { count } = await admin
      .from("chat_messages")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("role", "user")
      .gte("created_at", startOfDay.toISOString());
    if ((count ?? 0) >= DAILY_LIMIT) {
      return json({ error: `Daily limit of ${DAILY_LIMIT} questions reached. Try again tomorrow.` }, 429);
    }

    // operational snapshot
    const [batches, sources, types, products, movements, sales, expenses, users] = await Promise.all([
      admin.from("batches").select("*"),
      admin.from("sources").select("id, name"),
      admin.from("waste_types").select("id, name"),
      admin.from("products").select("*"),
      admin.from("stock_movements").select("*"),
      admin.from("sales").select("*"),
      admin.from("expenses").select("*"),
      admin.from("app_users").select("id, full_name, role, is_active"),
    ]);

    const srcName = (id) => sources.data?.find((x) => x.id === id)?.name || "unknown";
    const typeName = (id) => types.data?.find((x) => x.id === id)?.name || "unknown";
    const prodName = (id) => products.data?.find((x) => x.id === id)?.product_name || "unknown";
    const stockOf = (pid) =>
      (movements.data || []).filter((m) => m.product_id === pid).reduce((s, m) => s + Number(m.quantity || 0), 0);

    const snapshot = {
      batches: (batches.data || []).map((b) => ({
        code: b.batch_code, source: srcName(b.source_id), waste_type: typeName(b.waste_type_id),
        gross_weight_kg: b.gross_weight_kg, sorted_weight_kg: b.sorted_weight_kg,
        phase: b.production_phase, finalized: !!b.finalized_at, intake_date: b.intake_date, finalized_at: b.finalized_at,
      })),
      products: (products.data || []).map((p) => ({
        name: p.product_name, from_batch: batches.data?.find((b) => b.id === p.batch_id)?.batch_code || "unknown",
        weight_used_kg: p.weight_used_kg, quantity_made: p.quantity_made, in_stock: stockOf(p.id),
      })),
      sales: (sales.data || []).map((s) => ({
        product: prodName(s.product_id), quantity_sold: s.quantity_sold,
        total_amount_rm: s.unit_price, buyer_type: s.buyer_type, buyer_name: s.buyer_name, date: s.sale_date,
      })),
      expenses: (expenses.data || []).map((e) => ({
        product: prodName(e.product_id), category: e.category, amount_rm: e.amount, date: e.expense_date,
      })),
      waste_types: (types.data || []).map((t) => t.name),
      sources: (sources.data || []).map((s) => s.name),
      totals: {
        waste_collected_kg: (batches.data || []).reduce((s, b) => s + Number(b.gross_weight_kg || 0), 0),
        waste_diverted_kg: (batches.data || []).reduce((s, b) => s + Number(b.sorted_weight_kg || 0), 0),
        products_made: (products.data || []).reduce((s, p) => s + Number(p.quantity_made || 0), 0),
        total_revenue_rm: (sales.data || []).reduce((s, x) => s + Number(x.unit_price || 0), 0),
        total_expenses_rm: (expenses.data || []).reduce((s, x) => s + Number(x.amount || 0), 0),
        batches_total: (batches.data || []).length,
        batches_finalized: (batches.data || []).filter((b) => b.finalized_at).length,
        active_users: (users.data || []).filter((u) => u.is_active).length,
      },
    };

    // history scoped to THIS conversation only
    const { data: hist } = await admin
      .from("chat_messages")
      .select("role, content")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .limit(10);
    const historyText = (hist || []).reverse().map((h) => `${h.role === "user" ? "User" : "Assistant"}: ${h.content}`).join("\n");

    const systemPrompt = `You are the AI assistant built into Hara Makers' management platform. Hara Makers is a Malaysian social enterprise that upcycles plastic waste into products.

You help staff (administrators and operators) with questions about their live operational data (batches, waste, production, stock, finance, sales, expenses), navigation/how-to for the app, general questions, and translation.

RULES:
- Answer factual operational questions using ONLY the data snapshot below. Never invent numbers. If something isn't in the data, say so plainly.
- For a specific batch, product, or figure, quote the exact recorded value.
- Reply in the SAME language the user writes in (English, Malay, Mandarin, Tamil, etc.).
- Be concise and direct.
- App sections: Dashboard (overview + ESG report), Materials (sources, waste types, batches), Production (4-phase batch flow, products, stock), Finance (expenses, sales, reports), Settings (account, users, notes, messages, appearance).

CURRENT DATA SNAPSHOT (live):
${JSON.stringify(snapshot)}

RECENT CONVERSATION:
${historyText || "(no prior messages)"}`;

    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    if (!geminiKey) return json({ error: "AI key not configured on server." }, 500);

    async function callGemini() {
      return await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: String(message) }] }],
          }),
        }
      );
    }

    let geminiRes = await callGemini();
    if (geminiRes.status === 503) {
      await new Promise((r) => setTimeout(r, 1500));
      geminiRes = await callGemini();
    }

    const raw = await geminiRes.text();
    if (!geminiRes.ok) {
      if (geminiRes.status === 503) {
        return json({ error: "The AI is briefly busy. Please try again in a moment." }, 503);
      }
      return json({ error: `Gemini error (${geminiRes.status}): ${raw.slice(0, 300)}` }, 502);
    }

    let reply = "Sorry, I couldn't generate a reply.";
    try {
      const parsed = JSON.parse(raw);
      reply = parsed?.candidates?.[0]?.content?.parts?.[0]?.text || reply;
    } catch (_) {}

    await admin.from("chat_messages").insert([
      { user_id: userId, role: "user", content: String(message).trim(), conversation_id: conversationId },
      { user_id: userId, role: "assistant", content: reply, conversation_id: conversationId },
    ]);

    return json({ reply, conversation_id: conversationId });
  } catch (e) {
    return json({ error: "Server error: " + String(e) }, 500);
  }
});

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}