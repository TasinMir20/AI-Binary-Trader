import { useState, useEffect } from "react";
import "./App.css";

function App() {
	const [isEnabled, setIsEnabled] = useState(false);
	const [status, setStatus] = useState("");
	const [isLoading, setIsLoading] = useState(true);
	const [baseAmount, setBaseAmount] = useState(1);
	const [geminiKey, setGeminiKey] = useState("");

	// Load saved state on mount
	useEffect(() => {
		browser.storage.local.get(["scriptEnabled", "baseAmountForInvest", "geminiApiKey"]).then((result) => {
			setIsEnabled(result.scriptEnabled || false);
			if (result.baseAmountForInvest !== undefined) {
				setBaseAmount(result.baseAmountForInvest);
			}
			if (result.geminiApiKey) {
				setGeminiKey(result.geminiApiKey);
			}
			setIsLoading(false);
		});
	}, []);

	const handleToggle = async () => {
		const newState = !isEnabled;
		setIsLoading(true);
		setStatus("");

		try {
			// Save state
			await browser.storage.local.set({ scriptEnabled: newState });

			// Send message to background worker
			const response = await browser.runtime.sendMessage({
				action: "toggle",
				enabled: newState,
			});

			if (response?.success === false) {
				setStatus(response.error || "Failed to toggle");
				// Revert state
				await browser.storage.local.set({ scriptEnabled: !newState });
			} else {
				setIsEnabled(newState);
				setStatus(newState ? "Intelligence running" : "Intelligence stopped");
			}
		} catch (error) {
			console.error("Toggle error:", error);
			setStatus(error.message || "Error toggling script");
			// Revert state
			await browser.storage.local.set({ scriptEnabled: !newState });
		} finally {
			setIsLoading(false);
			// Clear status after 3 seconds
			setTimeout(() => setStatus(""), 3000);
		}
	};

	const handleBaseAmountChange = async (e) => {
		const value = parseInt(e.target.value) || 1;
		setBaseAmount(value);
		await browser.storage.local.set({ baseAmountForInvest: value });
	};

	const handleGeminiKeyChange = async (e) => {
		const value = e.target.value.trim();
		setGeminiKey(value);
		await browser.storage.local.set({ geminiApiKey: value });
	};

	return (
		<div className="app-container">
			<div className="app-card">
				<div className="header">
					<div className="logo">⚡</div>
					<h1 className="title">IQ Trader</h1>
					<p className="subtitle">Quotex Smart Trader</p>
				</div>

				<div className="invest-section">
					<label className="invest-label" htmlFor="geminiKey">
						Gemini API Key
					</label>
					<input id="geminiKey" type="password" className="invest-input api-key-input" value={geminiKey} onChange={handleGeminiKeyChange} placeholder="AI..." disabled={isEnabled} />
				</div>

				<div className="invest-section">
					<label className="invest-label" htmlFor="baseAmount">
						Base Investment ($)
					</label>
					<input id="baseAmount" type="number" className="invest-input" value={baseAmount} onChange={handleBaseAmountChange} min="1" disabled={isEnabled} />
				</div>

				<div className="toggle-section">
					<div className={`status-indicator ${isEnabled ? "active" : "inactive"}`}>
						<span className="status-dot"></span>
						<span className="status-text">{isEnabled ? "Active" : "Inactive"}</span>
					</div>

					<button className={`toggle-btn ${isEnabled ? "on" : "off"}`} onClick={handleToggle} disabled={isLoading}>
						<span className="toggle-knob"></span>
					</button>
				</div>

				{status && <div className={`status-message ${status.includes("running") ? "success" : status.includes("stopped") ? "info" : "error"}`}>{status}</div>}

				<div className="footer">
					<p className="footer-text">
						Toggle to turn it on <span className="highlight">market-qx.trade</span>
					</p>
				</div>
			</div>
		</div>
	);
}

export default App;
