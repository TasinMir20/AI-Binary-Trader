export default defineBackground(() => {
	console.log("IQ Trader: Background worker started", {
		id: browser.runtime.id,
	});

	// Listen for messages from popup and content script
	browser.runtime.onMessage.addListener(async (message, sender) => {
		if (message.action === "toggle") {
			try {
				// Find the active Quotex tab
				const tabs = await browser.tabs.query({
					url: "*://market-qx.trade/*",
				});

				if (tabs.length === 0) {
					return { success: false, error: "No Quotex tab found. Please open market-qx.trade first." };
				}

				// Send toggle message to all matching tabs
				for (const tab of tabs) {
					try {
						await browser.tabs.sendMessage(tab.id, {
							action: "toggle",
							enabled: message.enabled,
						});
					} catch (err) {
						// Content script not loaded yet — inject it and retry
						console.log("Content script not ready, injecting...");
						await browser.scripting.executeScript({
							target: { tabId: tab.id },
							files: ["/content-scripts/content.js"],
						});
						// Wait a moment for the script to initialize
						await new Promise((r) => setTimeout(r, 500));
						await browser.tabs.sendMessage(tab.id, {
							action: "toggle",
							enabled: message.enabled,
						});
					}
				}

				return { success: true };
			} catch (error) {
				console.error("Error forwarding toggle message:", error);
				return { success: false, error: error.message };
			}
		}

		// Handle status check from popup
		else if (message.action === "getStatus") {
			try {
				const result = await browser.storage.local.get(["scriptEnabled"]);
				return { enabled: result.scriptEnabled || false };
			} catch {
				return { enabled: false };
			}
		}

		// Handle trade prediction request from content script
		else if (message.action === "predictTrade") {
			const tabId = sender.tab?.id;
			const windowId = sender.tab?.windowId;

			// Process async and send result back via tabs.sendMessage
			(async () => {
				try {
					const config = await browser.storage.local.get(["geminiApiKey"]);
					const apiKey = config.geminiApiKey;

					if (!apiKey) {
						console.error("No Gemini API key configured");
						await browser.tabs.sendMessage(tabId, {
							action: "predictionResult",
							prediction: null,
							error: "No Gemini API key. Set it in the extension popup.",
						});
						return;
					}

					if (!windowId) {
						await browser.tabs.sendMessage(tabId, {
							action: "predictionResult",
							prediction: null,
							error: "Cannot identify the Quotex tab window.",
						});
						return;
					}

					const screenshotDataUrl = await browser.tabs.captureVisibleTab(windowId, {
						format: "jpeg",
						quality: 80,
					});

					const base64Image = screenshotDataUrl.split(",")[1];
					const aiResult = await callGeminiVision(apiKey, base64Image);

					await browser.tabs.sendMessage(tabId, {
						action: "predictionResult",
						...aiResult,
					});
				} catch (error) {
					console.error("Error in predictTrade:", error);
					await browser.tabs.sendMessage(tabId, {
						action: "predictionResult",
						prediction: null,
						error: error.message,
					});
				}
			})();

			// Return immediately (prediction will arrive via separate message)
			return { received: true };
		}
	});

	/**
	 * Call Gemini Vision API to analyze the trading chart screenshot.
	 * @param {string} apiKey - Gemini API key
	 * @param {string} base64Image - Base64 encoded screenshot
	 * @returns {Promise<"UP"|"DOWN">} Trade prediction
	 */
	async function callGeminiVision(apiKey, base64Image) {
		const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;

		const systemPrompt = `You are a professional Technical Analysis Expert specializing in short-term binary options trading. Your expertise is in interpreting the Williams Alligator and Fractals indicators on 1-minute timeframes. Your goal is to provide high-probability signals while strictly avoiding high-risk, sideways markets. You must be precise, direct, and factual based only on the provided image. Do not hallucinate or guess if the data is unclear.`;

		const userPrompt = `### TASK
		Analyze the attached screenshot of this trading chart and provide a trade suggestion for a 1-minute duration.

		### INDICATOR RULES
		1. **Alligator Awakening:** Identify if the Green (Lips), Red (Teeth), and Blue (Jaws) lines are starting to fan out from a tangled state.
		2. **Fractal Breakout:** Check if the current price candle has closed above the last Green Fractal (UP signal) or below the last Red Fractal (DOWN signal).
		3. **Trend Confirmation:** The Green Lips line must be on the top for an UP trade or on the bottom for a DOWN trade.

		### OUTPUT FORMAT
		Respond with a JSON object in this exact format:
		{
			"decision": "UP" | "DOWN" | "NO_TRADE",
			"reasoning": "Brief explanation of the Alligator state and Fractal break status",
			"risk_level": "Low" | "Medium" | "High",
			"trigger": "Exact price level to watch for the next entry"
		}

		### CONSTRAINT
		If the Alligator lines are intertwined or "sleeping," your decision must be "NO_TRADE."
		Make sure: Returning ONLY the JSON that parse able to Javascript Object using JSON.parse() method, nothing else, don't send incomplete JSON that not parsable.
		In the past you returned something like this, which is incomplete JSON
		{\n\t\"decision\": \"the value\",\n\t\"reasoning\": \"The Alligator......\",\n\t\"risk_level\": \"the value\",\n\t\"trigger`;

		const response = await fetch(API_URL, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				systemInstruction: {
					parts: [{ text: systemPrompt }],
				},
				contents: [
					{
						parts: [
							{ text: userPrompt },
							{
								inline_data: {
									mime_type: "image/jpeg",
									data: base64Image,
								},
							},
						],
					},
				],
				generationConfig: {
					temperature: 0.1,
					maxOutputTokens: 2048,
					responseMimeType: "application/json",
				},
			}),
		});

		if (!response.ok) {
			const errorData = await response.json().catch(() => ({}));
			throw new Error(errorData?.error?.message || `Gemini API error: ${response.status}`);
		}

		const data = await response.json();
		const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";

		// Parse JSON response and return the full object
		try {
			const result = JSON.parse(text);
			console.log("Gemini response:", result);
			// Normalize decision to uppercase
			result.decision = result.decision?.toUpperCase() || "NO_TRADE";
			return result;
		} catch (parseErr) {
			console.log("Gemini response:", text);
			console.warn("Failed to parse JSON, falling back to text search:", parseErr);
		}

		return { decision: "NO_TRADE", reasoning: text, risk_level: "Unknown", trigger: "N/A" };
	}
});
