import { Link } from "react-router-dom";

export const BackLink: React.FC = () => (
  <Link to="/" className="self-start text-sm opacity-70 hover:underline">
    ← All offices
  </Link>
);
