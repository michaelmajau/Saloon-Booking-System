import { WorkspaceLoading } from "./components/Loading";
import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import router from "./router";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <React.Suspense fallback={<WorkspaceLoading />}><RouterProvider router={router} /></React.Suspense>
  </React.StrictMode>
);