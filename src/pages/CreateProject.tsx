import { Navigate } from "react-router-dom";

// Redirect to sign up - users need to be logged in to create projects
export default function CreateProject() {
  return <Navigate to="/signup" replace />;
}
