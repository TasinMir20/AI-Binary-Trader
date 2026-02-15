export default defineContentScript({
	matches: ["*://market-qx.trade/*"],
	main() {
		console.log("IQ Trader: Content script loaded on Quotex");

		let isRunning = false;
		let cleanupFn = null;

		function makeWait(ms) {
			// let ms = seconds * 1000;
			console.log(`Waiting for ${ms / 1000} seconds...`);
			return new Promise((resolve) => setTimeout(resolve, ms));
		}

		/**
		 * Request AI prediction from background (screenshot + Gemini API).
		 * Uses two-way messaging: sends request, then waits for predictionResult message.
		 * @returns {Promise<{decision, reasoning, risk_level, trigger}|null>}
		 */
		function getAIPrediction() {
			return new Promise((resolve) => {
				// Set up a one-time listener for the prediction result
				const onResult = (message) => {
					if (message.action === "predictionResult") {
						browser.runtime.onMessage.removeListener(onResult);
						clearTimeout(timeout);

						if (message.error) {
							console.error("AI prediction error:", message.error);
							resolve(null);
						} else {
							const { action, ...aiResult } = message;
							console.log("🤖 AI response:", aiResult);
							resolve(aiResult);
						}
					}
				};

				browser.runtime.onMessage.addListener(onResult);

				// Timeout after 30 seconds
				const timeout = setTimeout(() => {
					browser.runtime.onMessage.removeListener(onResult);
					console.error("AI prediction timed out");
					resolve(null);
				}, 30000);

				// Send the request to background
				browser.runtime.sendMessage({ action: "predictTrade" }).catch((err) => {
					browser.runtime.onMessage.removeListener(onResult);
					clearTimeout(timeout);
					console.error("Failed to send predictTrade:", err);
					resolve(null);
				});
			});
		}

		const lossAmountCalculate = (closeTrades, baseAmountForInvest = 0) => {
			let loss = 0;
			// const closeTrades = document.querySelectorAll(".trades-list-item__close");
			if (closeTrades.length) {
				for (const trade of closeTrades) {
					let deltaElement = trade.querySelector(".trades-list-item__delta");
					if (deltaElement) {
						const fullText = deltaElement.textContent;
						const innerText = deltaElement.querySelector(".trades-list-item__delta-right").textContent;
						let invest = fullText.replace(innerText, "").trim();
						const cleanString = invest.replace(/[^\d.]/g, "");
						invest = parseInt(cleanString);
						console.log("Invest: ", invest);

						const tradeWon = innerText.startsWith("+") ? true : false;
						const match = innerText.match(/[\d.]+/);
						const returnAmount = Number(match ? match[0] : null);
						const tradeDraw = invest == returnAmount;
						if (tradeDraw) {
							continue;
						} else if (tradeWon) {
							break;
						} else {
							loss = loss + invest;
						}
					} else {
						loss = 0;
						console.log("deltaElement element not found in lossAmountCalculate()");
					}
				}
			}

			return loss;
		};

		async function runScript() {
			const settings = await browser.storage.local.get(["baseAmountForInvest"]);
			const baseAmountForInvest = settings.baseAmountForInvest || 1;
			console.log("Base investment amount:", baseAmountForInvest);

			let timeoutId;
			console.log("✅ Intelligence started!");

			const title = document.title;
			console.log("Page title:", title);

			let lastTradePlaceTime = false;

			const runTradeStrategy = async () => {
				console.log("Running...");

				// const balance = document.querySelector(".---react-features-Usermenu-styles-module__infoBalance--pVBHU");

				const tradeOpen = document.querySelector("#trade-item-open");
				if (tradeOpen) {
					let deltaElement = tradeOpen.querySelector("#trade-item-open .trades-list-item__delta");
					if (deltaElement) {
						const fullText = deltaElement.textContent;
						const innerText = deltaElement.querySelector(".trades-list-item__delta-right").textContent;

						let currentInvest = fullText.replace(innerText, "").trim();
						const cleanString = currentInvest.replace(/[^\d.]/g, "");
						currentInvest = parseInt(cleanString);
						console.log("currentInvest: ", currentInvest);
					} else {
						console.log("deltaElement element not found");
					}
				} else {
					console.log("No open trade");

					const upButton = document.querySelector(".button.call-btn.section-deal__button");
					const downButton = document.querySelector(".button.put-btn.section-deal__button");

					const closeTrades = document.querySelectorAll(".trades-list-item__close");
					if (closeTrades.length) {
						const lastCloseTrade = closeTrades[0];
						let deltaElement = lastCloseTrade.querySelector(".trades-list-item__delta");
						if (deltaElement) {
							const incDecButtons = document.querySelectorAll(".section-deal__investment.section-deal__input-black .input-control__button");
							const decBtn = incDecButtons[0];
							const incBtn = incDecButtons[1];

							const fullText = deltaElement.textContent;
							const innerText = deltaElement.querySelector(".trades-list-item__delta-right").textContent;
							let lastInvest = fullText.replace(innerText, "").trim();
							const cleanString = lastInvest.replace(/[^\d.]/g, "");
							lastInvest = parseInt(cleanString);
							console.log("last Invest: ", lastInvest);

							const investInput = document.querySelector(".section-deal__investment.section-deal__input-black .input-control__input");
							const cleanString1 = investInput?.value?.replace(/[^\d.]/g, "");
							let amountToInvest = parseInt(cleanString1);

							const lastTradeWon = innerText.startsWith("+") ? true : false;
							const match = innerText.match(/[\d.]+/);
							const lastReturnAmount = Number(match ? match[0] : null);
							const lastTradeDraw = lastInvest == lastReturnAmount;
							console.log({ lastInvest, lastReturn: lastReturnAmount, profit: lastReturnAmount - lastInvest });

							if (!lastTradeWon || lastTradeDraw) {
								if (lastTradeDraw) {
									console.log("Last Trade was draw");
								} else {
									console.log("Last Trade was loss");
								}

								const lossAmount = lossAmountCalculate(closeTrades, baseAmountForInvest);

								console.log("Loss amount: ", lossAmount);

								const forInvest = lossAmount * 2 || baseAmountForInvest;
								if (amountToInvest != forInvest) {
									while (true) {
										const investInput = document.querySelector(".section-deal__investment.section-deal__input-black .input-control__input");
										const cleanString = investInput?.value?.replace(/[^\d.]/g, "");
										let amountToInvest = parseInt(cleanString);
										if (amountToInvest == 3000 && forInvest > 3000) {
											break;
										} else if (amountToInvest < forInvest) {
											incBtn.click();
										} else if (amountToInvest > forInvest) {
											decBtn.click();
										} else {
											break;
										}

										await makeWait(5);
									}
								}
							} else {
								console.log("Last Trade was Won");

								if (amountToInvest != baseAmountForInvest) {
									while (true) {
										const investInput = document.querySelector(".section-deal__investment.section-deal__input-black .input-control__input");
										const cleanString = investInput?.value?.replace(/[^\d.]/g, "");
										let amountToInvest = parseInt(cleanString);

										if (amountToInvest < baseAmountForInvest) {
											incBtn.click();
										} else if (amountToInvest > baseAmountForInvest) {
											decBtn.click();
										} else {
											break;
										}

										await makeWait(5);
									}
								}
							}

							const timeNow = new Date();
							if (timeNow >= lastTradePlaceTime) {
								// Get AI prediction from Gemini
								console.log("AI processing");
								const aiResult = await getAIPrediction();
								console.log("DONE AI processing");

								if (aiResult?.risk_level === "High") {
									console.warn("⚠️ Avoiding trade |", aiResult?.decision, "|", aiResult?.reasoning || "No AI response");
								} else if (aiResult?.decision === "UP") {
									upButton.click();
									console.log("📈 Placed UP trade | Reasoning:", aiResult.reasoning, "| Risk:", aiResult.risk_level);
								} else if (aiResult?.decision === "DOWN") {
									downButton.click();
									console.log("📉 Placed DOWN trade | Reasoning:", aiResult.reasoning, "| Risk:", aiResult.risk_level);
								} else {
									console.warn("⚠️ Skipping trade |", aiResult?.decision, "|", aiResult?.reasoning || "No AI response");
								}

								const cooldown = new Date();
								cooldown.setSeconds(cooldown.getSeconds() + 5);
								lastTradePlaceTime = cooldown;
							}
						} else {
							console.log("deltaElement element not found");
						}
					}
				}

				// timeoutId = setTimeout(runTradeStrategy, 1000);
			};

			// Example: Set up an interval that does something repeatedly
			timeoutId = setTimeout(runTradeStrategy, 1000);

			// Return a cleanup function (optional)
			return () => {
				clearTimeout(timeoutId);
			};
		}

		/**
		 * This function runs when you toggle the extension OFF.
		 * Any cleanup logic goes here.
		 */
		function stopScript() {
			console.log("🛑 Intelligence stopped!");

			// Call the cleanup function if runScript() returned one
			if (cleanupFn && typeof cleanupFn === "function") {
				cleanupFn();
				cleanupFn = null;
			}
		}

		// Listen for toggle messages from background worker
		browser.runtime.onMessage.addListener(async (message) => {
			if (message.action === "toggle") {
				if (message.enabled && !isRunning) {
					isRunning = true;
					cleanupFn = await runScript();
					// Persist state
					browser.storage.local.set({ scriptEnabled: true });
				} else if (!message.enabled && isRunning) {
					isRunning = false;
					stopScript();
					// Persist state
					browser.storage.local.set({ scriptEnabled: false });
				}
			}
		});

		// Check if script was previously enabled (persist across page reloads)
		browser.storage.local.get(["scriptEnabled"]).then(async (result) => {
			if (result.scriptEnabled) {
				isRunning = true;
				cleanupFn = await runScript();
			}
		});
	},
});
