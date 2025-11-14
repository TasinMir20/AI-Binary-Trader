export default defineContentScript({
	matches: ["*://market-qx.trade/*"],
	main() {
		console.log("IQ Trader: Content script loaded on Quotex");

		let isRunning = false;
		let cleanupFn = null;

		// ╔══════════════════════════════════════════════════════════════╗
		// ║                    YOUR SCRIPT HERE                         ║
		// ║  Write your automation logic inside runScript().             ║
		// ║  Return a cleanup function from runScript() if needed.      ║
		// ╚══════════════════════════════════════════════════════════════╝

		/**
		 * This function runs when you toggle the extension ON.
		 * Write your automation logic here (click buttons, read data, etc.)
		 *
		 * @returns {Function|undefined} Optional cleanup function that runs on toggle OFF
		 *
		 * Examples:
		 *   - document.querySelector('.btn-call').click()  // Click the "Up" button
		 *   - document.querySelector('.btn-put').click()   // Click the "Down" button
		 *   - document.querySelector('.block-deal__item input').value  // Read investment amount
		 */
		function runScript() {
			const baseAmountForInvest = 5;

			let intervalId;
			console.log("✅ Script started! Write your automation code here.");

			// Example: Log some page info
			const title = document.title;
			console.log("Page title:", title);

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

			const f = async () => {
				console.log("Running...");

				const upButton = document.querySelector(".button.call-btn.section-deal__button");
				const downButton = document.querySelector(".button.put-btn.section-deal__button");

				const balance = document.querySelector(".---react-features-Usermenu-styles-module__infoBalance--pVBHU");
				const investment = document.querySelector(".section-deal__investment.section-deal__input-black .input-control__input");
				const investmentAmount = parseInt(investment);

				// const incDecButtons = document.querySelectorAll(".section-deal__investment.section-deal__input-black .input-control__button");
				// const dec = incDecButtons[0];
				// const inc = incDecButtons[1];

				// inc.click();

				const tradeOpen = document.querySelector("#trade-item-open");
				if (tradeOpen) {
					let deltaElement = tradeOpen.querySelector("#trade-item-open .trades-list-item__delta");
					if (deltaElement) {
						const fullText = deltaElement.textContent;
						const innerText = deltaElement.querySelector(".trades-list-item__delta-right").textContent;

						let currentInvest = fullText.replace(innerText, "").trim();
						currentInvest = parseInt(currentInvest);
						console.log("currentInvest: ", currentInvest);
					} else {
						console.log("deltaElement element not found");
					}
				} else {
					console.log("No open trade");
					const closeTrades = document.querySelectorAll(".trades-list-item__close");
					if (closeTrades.length) {
						const lastCloseTrade = closeTrades[0];
						let deltaElement = lastCloseTrade.querySelector(".trades-list-item__delta");
						if (deltaElement) {
							const fullText = deltaElement.textContent;
							const innerText = deltaElement.querySelector(".trades-list-item__delta-right").textContent;
							let lastInvest = fullText.replace(innerText, "").trim();
							lastInvest = parseInt(lastInvest);
							console.log("last Invest: ", lastInvest);

							const lastTradeWon = innerText.startsWith("+") ? true : false;
							if (!lastTradeWon) {
								console.log("Last Trade was loss");
								const investment = document.querySelector(".section-deal__investment.section-deal__input-black .input-control__input");
								const investmentAmount = parseInt(investment.value);

								const doubleOfLastInvest = lastInvest * 2;
								console.log("investmentAmount: ", investmentAmount);
								console.log("doubleOfLastInvest: ", doubleOfLastInvest);
								if (investmentAmount != doubleOfLastInvest) {
									console.log("STep 1");
									while (true) {
										const incDecButtons = document.querySelectorAll(".section-deal__investment.section-deal__input-black .input-control__button");
										const dec = incDecButtons[0];
										const inc = incDecButtons[1];

										console.log("STep 2");

										const investment = document.querySelector(".section-deal__investment.section-deal__input-black .input-control__input");
										const investmentAmount = parseInt(investment.value);

										console.log("STep 3", { investmentAmount, doubleOfLastInvest });

										await makeWait(200);

										if (investmentAmount < doubleOfLastInvest) {
											console.log("INC");
											inc.click();

											const investment = document.querySelector(".section-deal__investment.section-deal__input-black .input-control__input");
											const investmentAmount = parseInt(investment.value);

											console.log("Value after click", investmentAmount);
										} else if (investmentAmount > doubleOfLastInvest) {
											console.log("DEC");
											dec.click();
										} else {
											break;
										}
									}
								}
							} else {
								console.log("Last Trade was Won");

								const investment = document.querySelector(".section-deal__investment.section-deal__input-black .input-control__input");
								const investmentAmount = parseInt(investment.value);

								if (investmentAmount != baseAmountForInvest) {
									while (true) {
										const incDecButtons = document.querySelectorAll(".section-deal__investment.section-deal__input-black .input-control__button");
										const dec = incDecButtons[0];
										const inc = incDecButtons[1];

										const investment = document.querySelector(".section-deal__investment.section-deal__input-black .input-control__input");
										const investmentAmount = parseInt(investment.value);
										await makeWait(200);

										if (investmentAmount < baseAmountForInvest) {
											console.log("INC");
											inc.click();
										} else if (investmentAmount > baseAmountForInvest) {
											console.log("DEC");
											dec.click();
										} else {
											break;
										}
									}
								}
							}

							if (getAtomicBinary()) {
								upButton.click();
							} else {
								downButton.click();
							}
						} else {
							console.log("deltaElement element not found");
						}
					}
				}

				///

				// document.addEventListener("click", () => {
				// 	console.log("Clicked");
				// });

				// console.log(balance.innerText);

				// if (downButton) {
				// 	downButton.click();
				// } else {
				// 	console.log("Button not found!");
				// }

				intervalId = setTimeout(f, 3000);
			};

			// Example: Set up an interval that does something repeatedly
			intervalId = setTimeout(f, 1000);

			// Return a cleanup function (optional)
			return () => {
				clearInterval(intervalId);
			};
		}

		/**
		 * This function runs when you toggle the extension OFF.
		 * Any cleanup logic goes here.
		 */
		function stopScript() {
			console.log("🛑 Script stopped!");

			// Call the cleanup function if runScript() returned one
			if (cleanupFn && typeof cleanupFn === "function") {
				cleanupFn();
				cleanupFn = null;
			}
		}

		// Listen for toggle messages from background worker
		browser.runtime.onMessage.addListener((message) => {
			if (message.action === "toggle") {
				if (message.enabled && !isRunning) {
					isRunning = true;
					cleanupFn = runScript();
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
		browser.storage.local.get(["scriptEnabled"]).then((result) => {
			if (result.scriptEnabled) {
				isRunning = true;
				cleanupFn = runScript();
			}
		});
	},
});
