import ReactDOM from "react-dom/client";
import "./index.css";
import App from "./App";
import { TenantGate } from "./wrappers/tenant-gate";

const root = ReactDOM.createRoot(document.getElementById("root") as HTMLElement);
root.render(
  <TenantGate>
    <App />
  </TenantGate>,
);
