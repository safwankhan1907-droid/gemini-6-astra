const generateReply = async ({
  prompt,
  category = 'bot',
  history = [],
  botName = 'Gemini 6 Astra',
}) => {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return `[${botName} - ${category} mode] Received: "${prompt}". Add GEMINI_API_KEY in backend/.env to enable live AI replies.`;
  }

  const modeInstructions = {
    coding:
      'You are in Coding (</>) mode. Write clean, production-ready code, pinpoint bugs or root causes directly, explain technical trade-offs concisely, and use proper fenced code blocks.',
    study:
      'You are in Study (📖) mode. Explain concepts step-by-step in clear, easy-to-remember notes, highlight key definitions and exam points, and include quick examples or summary takeaways.',
    financial:
      'You are in Financial Bot (₹) mode. Provide practical budgeting, expense-tracking, cash-flow, and financial planning guidance with clear numbers and structured steps (while noting standard financial disclaimers when appropriate).',
    professional:
      'You are in Professional Bot (💼) mode. Respond in a crisp, polished, executive, well-structured tone suitable for client communication, documentation, and formal workflows.',
    bot:
      'You are in Astra Bot (✦) mode. Respond in a warm, clear, smart, conversational tone and match the user’s language (including Hinglish if the user writes in Hinglish) without robotic filler.',
  };

  const selectedInstruction = modeInstructions[category] || modeInstructions.bot;

  const formattedHistory = history.slice(-10).map((msg) => ({
    role: msg.sender === 'user' ? 'user' : 'model',
    parts: [{ text: msg.content }],
  }));

  const contents = [
    ...formattedHistory,
    { role: 'user', parts: [{ text: prompt }] },
  ];

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [
            {
              text: `You are ${botName}, an AI assistant. ${selectedInstruction}`,
            },
          ],
        },
        contents,
      }),
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`AI API error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || 'No response text returned by model.';
};

module.exports = { generateReply };