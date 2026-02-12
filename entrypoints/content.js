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

		const getAtomicBinary = () => {
			// Create a 1-byte buffer
			const array = new Uint8Array(1);

			// Fill it with cryptographically strong random values
			window.crypto.getRandomValues(array);

			// Use the least significant bit (LSB) to get 0 or 1
			// This ensures a perfectly uniform distribution
			return array[0] & 1;
		};

		async function runScript() {
			// Read base investment amount from popup settings (defaults to 1)
			const settings = await browser.storage.local.get(["baseAmountForInvest"]);
			const baseAmountForInvest = settings.baseAmountForInvest || 1;
			console.log("Base investment amount:", baseAmountForInvest);

			let timeoutId;
			console.log("✅ Intelligence started!");

			// Example: Log some page info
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
							const fullText = deltaElement.textContent;
							const innerText = deltaElement.querySelector(".trades-list-item__delta-right").textContent;
							let lastInvest = fullText.replace(innerText, "").trim();
							const cleanString = lastInvest.replace(/[^\d.]/g, "");
							lastInvest = parseInt(cleanString);
							console.log("last Invest: ", lastInvest);

							const incDecButtons = document.querySelectorAll(".section-deal__investment.section-deal__input-black .input-control__button");
							const dec = incDecButtons[0];
							const inc = incDecButtons[1];

							const lastTradeWon = innerText.startsWith("+") ? true : false;
							if (!lastTradeWon) {
								console.log("Last Trade was loss");
								const investment = document.querySelector(".section-deal__investment.section-deal__input-black .input-control__input");
								const cleanString = investment?.value?.replace(/[^\d.]/g, "");
								let investmentAmount = parseInt(cleanString);

								const doubleOfLastInvest = lastInvest * 2;

								if (investmentAmount != doubleOfLastInvest) {
									while (true) {
										const investment = document.querySelector(".section-deal__investment.section-deal__input-black .input-control__input");
										const cleanString = investment?.value?.replace(/[^\d.]/g, "");
										let investmentAmount = parseInt(cleanString);
										if (investmentAmount == 3000 && doubleOfLastInvest > 3000) {
											break;
										} else if (investmentAmount < doubleOfLastInvest) {
											inc.click();
										} else if (investmentAmount > doubleOfLastInvest) {
											dec.click();
										} else {
											break;
										}

										await makeWait(5);
									}
								}
							} else {
								console.log("Last Trade was Won");

								const investment = document.querySelector(".section-deal__investment.section-deal__input-black .input-control__input");
								const cleanString = investment?.value?.replace(/[^\d.]/g, "");
								let investmentAmount = parseInt(cleanString);

								if (investmentAmount != baseAmountForInvest) {
									while (true) {
										const investment = document.querySelector(".section-deal__investment.section-deal__input-black .input-control__input");
										const cleanString = investment?.value?.replace(/[^\d.]/g, "");
										let investmentAmount = parseInt(cleanString);

										if (investmentAmount < baseAmountForInvest) {
											inc.click();
										} else if (investmentAmount > baseAmountForInvest) {
											dec.click();
										} else {
											break;
										}

										await makeWait(5);
									}
								}
							}

							const timeNow = new Date();
							if (timeNow >= lastTradePlaceTime) {
								if (getAtomicBinary()) {
									upButton.click();
								} else {
									downButton.click();
								}

								const timeNow = new Date();
								timeNow.setSeconds(timeNow.getSeconds() + 5);
								lastTradePlaceTime = timeNow;
							}
						} else {
							console.log("deltaElement element not found");
						}
					}
				}

				timeoutId = setTimeout(runTradeStrategy, 1000);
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
