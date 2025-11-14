import { defineConfig } from "wxt";

export default defineConfig({
	modules: ["@wxt-dev/module-react"],
	manifest: {
		permissions: ["storage", "scripting", "tabs"],
		host_permissions: ["*://market-qx.trade/*"],
	},
});
