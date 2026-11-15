// AI-assisted: see AI-ATTRIBUTION.md
import { configureServerUrl } from "./network/ServerConfig";
import "./index.css";
import { createRoot } from "react-dom/client";
import App from "./App";
import { library } from "@fortawesome/fontawesome-svg-core";
import { fab } from "@fortawesome/free-brands-svg-icons";
import UserInfoProvider from "./components/userInfo/UserInfoProvider";
import ToastInfoProvider from "./components/toaster/ToastInfoProvider";

library.add(fab);

const container = document.getElementById("root")!;
configureServerUrl(import.meta.env.VITE_SERVER_URL ?? "");

const root = createRoot(container);

root.render(
  <UserInfoProvider>
    <ToastInfoProvider>
      <App />
    </ToastInfoProvider>
  </UserInfoProvider>
);
