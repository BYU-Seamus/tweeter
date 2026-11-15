// AI-assisted: see AI-ATTRIBUTION.md
// Kept separate so Node/Jest tests can inject a URL without evaluating Vite's import.meta.
let serverUrl = "";
export function configureServerUrl(url: string): void { serverUrl = url; }
export function getServerUrl(): string { return serverUrl; }
