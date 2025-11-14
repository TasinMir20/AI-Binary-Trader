import { useState, useEffect } from "react";
import "./App.css";

function App() {
	const [isEnabled, setIsEnabled] = useState(false);
	const [status, setStatus] = useState("");
	const [isLoading, setIsLoading] = useState(true);

	// Load saved state on mount
	useEffect(() => {
		browser.storage.local.get(["scriptEnabled"]).then((result) => {
			setIsEnabled(result.scriptEnabled || false);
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
				setStatus(newState ? "Script running" : "Script stopped");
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

	return (
		<div className="app-container">
			<div className="app-card">
				<div className="header">
					<div className="logo">⚡</div>
					<h1 className="title">IQ Trader</h1>
					<p className="subtitle">Quotex Script Runner</p>
				</div>

				<div className="toggle-section">
					<div className={`status-indicator ${isEnabled ? "active" : "inactive"}`}>
						<span className="status-dot"></span>
						<span className="status-text">{isEnabled ? "Active" : "Inactive"}</span>
					</div>

					<button
						className={`toggle-btn ${isEnabled ? "on" : "off"}`}
						onClick={handleToggle}
						disabled={isLoading}
					>
						<span className="toggle-knob"></span>
					</button>
				</div>

				{status && (
					<div className={`status-message ${status.includes("running") ? "success" : status.includes("stopped") ? "info" : "error"}`}>
						{status}
					</div>
				)}

				<div className="footer">
					<p className="footer-text">
						Toggle to run your script on{" "}
						<span className="highlight">market-qx.trade</span>
					</p>
				</div>
			</div>
		</div>
	);
}

export default App;
