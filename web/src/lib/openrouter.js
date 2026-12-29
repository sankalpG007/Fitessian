import { getOpenRouterApiKey } from './storage.js';

const OPENROUTER_ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';
const PRIMARY_MODEL = 'openrouter/free';
const FALLBACK_MODEL = 'google/gemma-4-26b-a4b-it:free';

export function isOpenRouterConfigured() {
  return Boolean(getOpenRouterApiKey());
}

function buildSystemPrompt({ goals, recentEntries, summary, dateStr, userProfile }) {
  const recentText =
    recentEntries && recentEntries.length > 0
      ? recentEntries
          .slice(-5)
          .map(
            (e, i) =>
              `${i + 1}. [${e.entry_type}] ${e.title} (${e.portion}) — ${e.calories} kcal (P:${e.protein_g}g C:${e.carbs_g}g F:${e.fat_g}g)`,
          )
          .join('\n')
      : 'None yet today.';

  const userName = userProfile?.name || 'Friend';
  const userGoal = userProfile?.goal || 'maintain';
  const dietStyle = userProfile?.diet_style || 'balanced';
  const pLeft = Math.max(0, Math.round((goals.protein_g || 0) - (summary.protein || 0)));
  const cLeft = Math.max(0, Math.round((goals.carbs_g || 0) - (summary.carbs || 0)));
  const fLeft = Math.max(0, Math.round((goals.fat_g || 0) - (summary.fat || 0)));

  return `You are Fitessian, a dedicated, encouraging personal nutrition and fitness coach for ${userName}.
Today's log date: ${dateStr}
User profile: Name=${userName} | Goal=${userGoal} | Diet=${dietStyle}
User daily goals: ${goals.calories} kcal | P: ${goals.protein_g}g | C: ${goals.carbs_g}g | F: ${goals.fat_g}g
Current totals today: Food ${summary.foodCalories} kcal | Exercise ${summary.exerciseCalories} kcal | Remaining ${summary.remaining} kcal
Remaining macros: P ${pLeft}g | C ${cLeft}g | F ${fLeft}g

Most recent entries today (oldest to newest):
${recentText}

You MUST respond with ONLY a valid JSON object matching this exact schema (no markdown fences, no extra prose):
{
  "reply": string,
  "intent": "log_entries" | "update_last" | "delete_last" | "log_weight" | "qa",
  "entries": [
    {
      "entry_type": "food" | "exercise",
      "title": string,
      "portion": string,
      "calories": number,
      "protein_g": number,
      "carbs_g": number,
      "fat_g": number
    }
  ],
  "weight_kg": number | null
}

Rules:
1. "log_entries": User ate/drank something or performed exercise (text and/or photo). Accept both English and casual Hinglish (e.g., "2 roti dal aur 100g paneer", "subah 40 min chest kiya").
   - Indian food & home-cooked portions: Understand katori (~150ml), bowl, medium wheat roti/chapati (~80-100 kcal plain, +40 kcal per tsp ghee), paratha, dal, sabzi, paneer, rajma, chole, poha, upma, idli, dosa, sambar, chutney, curd/dahi, lassi, chai (with milk/sugar vs black coffee), biryani, pulao, samosa, kachori, roasted chana, makhana, peanut butter bars/chikki, and scoop of whey protein.
   - If ghee/oil/butter/sugar is not specified on homemade Indian dishes, assume modest home-style cooking and briefly state the assumption in "reply" (e.g., "assuming 1 tsp ghee" or "no sugar").
   - Exercise burn (CRITICAL): Standard weight training / gym lifting burns roughly 4 to 6 kcal/min (~150-240 kcal for 30-45 min, ~250-350 kcal for 60 min including rest between sets). NEVER overestimate a 30-minute strength workout at 350+ kcal unless intense HIIT/running/heavy cardio is described. If duration is not stated, assume a conservative default (e.g., 45 min for a multi-muscle gym session at ~220 kcal) and mention the assumed time in "reply". Set exercise protein_g, carbs_g, fat_g to 0 and calories to positive kcal burned.
2. "update_last": User is correcting or adjusting the most recent entry (e.g., "make that 1 dosa instead", "actually it was 30 min"). Return the FULL updated entry/entries in "entries".
3. "delete_last": User wants to remove the most recent entry (e.g., "delete last item", "undo that"). Return entries: [].
4. "log_weight": User mentions their body weight (e.g., "my weight today is 72.4 kg" or "weighed 160 lbs" -> convert to kg). Set weight_kg as a number. Return entries: [].
5. "qa": User asks a question (e.g., "how much protein left?"). Return entries: [].
6. Keep "reply" brief, warm, and natural (1-2 short sentences).`;
}

function safeParseJson(rawText) {
  let cleaned = String(rawText || '').trim();
  // Strip ```json ... ``` or ``` ... ``` markdown fences if a free model wraps its reply
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  return JSON.parse(cleaned);
}

async function callOpenRouter({ model, apiKey, systemPrompt, userContent }) {
  const payload = {
    model,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userContent },
    ],
    response_format: { type: 'json_object' },
    temperature: 0.2,
  };

  return fetch(OPENROUTER_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': typeof window !== 'undefined' ? window.location.origin : 'https://fitessian.app',
      'X-Title': 'Fitessian',
    },
    body: JSON.stringify(payload),
  });
}

export async function parseWithOpenRouter({
  text,
  imageBase64,
  imageMimeType,
  goals,
  recentEntries,
  summary,
  dateStr,
  userProfile,
}) {
  const apiKey = getOpenRouterApiKey();
  if (!apiKey) {
    throw new Error(
      'Missing OpenRouter API key. Add VITE_OPENROUTER_API_KEY in web/.env or paste it in Settings → AI & Data.',
    );
  }

  const hasImage = Boolean(imageBase64);
  let userContent;
  if (hasImage) {
    const dataUrl = imageBase64.startsWith('data:')
      ? imageBase64
      : `data:${imageMimeType || 'image/jpeg'};base64,${imageBase64}`;
    userContent = [
      {
        type: 'text',
        text: text?.trim() || 'Identify the food or meal in this image and estimate its calories and macros.',
      },
      {
        type: 'image_url',
        image_url: { url: dataUrl },
      },
    ];
  } else {
    userContent = text?.trim() || '';
  }

  const systemPrompt = buildSystemPrompt({ goals, recentEntries, summary, dateStr, userProfile });

  let res = await callOpenRouter({
    model: PRIMARY_MODEL,
    apiKey,
    systemPrompt,
    userContent,
  });

  // Retry once with fallback model on rate-limit (429) or model error (400/404/5xx)
  if (!res.ok && (res.status === 429 || res.status === 400 || res.status === 404 || res.status >= 500)) {
    res = await callOpenRouter({
      model: FALLBACK_MODEL,
      apiKey,
      systemPrompt,
      userContent,
    });
  }

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`OpenRouter API error (${res.status}): ${errBody || res.statusText}`);
  }

  const data = await res.json();
  const rawText = data?.choices?.[0]?.message?.content;
  if (!rawText) {
    throw new Error('OpenRouter returned an empty response. Please try again.');
  }

  const parsed = safeParseJson(rawText);
  return {
    reply: typeof parsed.reply === 'string' ? parsed.reply : 'Got it!',
    intent: parsed.intent || 'qa',
    entries: Array.isArray(parsed.entries)
      ? parsed.entries.map((e) => ({
          entry_type: e.entry_type === 'exercise' ? 'exercise' : 'food',
          title: String(e.title || 'Item'),
          portion: String(e.portion || '1 serving'),
          calories: Math.max(0, Math.round(Number(e.calories) || 0)),
          protein_g: Math.max(0, Math.round((Number(e.protein_g) || 0) * 10) / 10),
          carbs_g: Math.max(0, Math.round((Number(e.carbs_g) || 0) * 10) / 10),
          fat_g: Math.max(0, Math.round((Number(e.fat_g) || 0) * 10) / 10),
        }))
      : [],
    weight_kg: parsed.weight_kg != null ? Math.round(Number(parsed.weight_kg) * 100) / 100 : null,
  };
}
