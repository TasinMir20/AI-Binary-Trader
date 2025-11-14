export default defineBackground(() => {
	console.log("IQ Trader: Background worker started", {
		id: browser.runtime.id,
	});

	// Listen for toggle messages from popup and forward to content script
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
					await browser.tabs.sendMessage(tab.id, {
						action: "toggle",
						enabled: message.enabled,
					});
				}

				return { success: true };
			} catch (error) {
				console.error("Error forwarding toggle message:", error);
				return { success: false, error: error.message };
			}
		}

		// Handle status check from popup
		if (message.action === "getStatus") {
			try {
				const result = await browser.storage.local.get(["scriptEnabled"]);
				return { enabled: result.scriptEnabled || false };
			} catch {
				return { enabled: false };
			}
		}
	});
});
