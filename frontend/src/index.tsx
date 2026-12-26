import ReactDOM from "react-dom/client";
import "./index.css";
import App from "./App";
import { newAddress } from "./client/tenant/moved-site";
import { TenantGate } from "./wrappers/tenant-gate";
import { slugFromPath } from "./client/tenant/tenant";
import { PlatformPage } from "./pages/platform/platform-page";

const movedTo = newAddress(process.env.REACT_APP_REDIRECT_TO, window.location);

if (movedTo) {
  window.location.replace(movedTo);
} else {
  const root = ReactDOM.createRoot(document.getElementById("root") as HTMLElement);
  root.render(
    slugFromPath(window.location.pathname) === "platform" ? (
      <PlatformPage />
    ) : (
      <TenantGate>
        <App />
      </TenantGate>
    ),
  );
}
