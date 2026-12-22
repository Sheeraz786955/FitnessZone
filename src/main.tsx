import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "./style.css";
import { createRoot } from "react-dom/client";
import { lazy, Suspense, useEffect } from "react";
import { HashRouter, Routes, Route, Navigate, Link } from "react-router-dom";
import { Toaster } from "sonner";
import { Public } from "./pages/public/Public";
import { Page } from "./pages/admin/Page";
import { useApp, warnSize } from "./stores/app";
import { downloadRaw } from "./services/storage";
import { items, details } from "./routes/items";
import { Button, Loading, ErrorMessage } from "./components/ui";
const Admin = lazy(() => import("./layouts/Admin"));
const Pricing = lazy(() => import("./pages/admin/Pricing"));
const Members = lazy(() => import("./pages/admin/Members"));
const Requests = lazy(() => import("./pages/admin/Requests"));
function App() {
  const { auth, error } = useApp();
  useEffect(warnSize, []);
  if (error)
    return (
      <main className="content">
        <h1>Local storage unavailable</h1>
        <ErrorMessage>{error}</ErrorMessage>
        <div className="flex gap-4 mt-6 flex-wrap">
          <Button onClick={() => location.reload()}>Retry</Button>
          {error.includes("preserved") && (
            <Button onClick={downloadRaw}>Download original data</Button>
          )}
        </div>
      </main>
    );
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        {Object.entries({
          "/": "Train. Transform. Achieve.",
          about: "About",
          plans: "Plans",
          trainers: "Trainers",
          contact: "Contact",
          "subscribe/:planId": "Subscribe",
          "subscription-success": "Subscription confirmation",
        }).map(([path, title]) => (
          <Route key={path} path={path} element={<Public title={title} />} />
        ))}
        <Route
          path="login"
          element={
            auth ? (
              <Navigate replace to="/admin/dashboard" />
            ) : (
              <Public title="Login" />
            )
          }
        />
        <Route
          path="admin"
          element={auth ? <Admin /> : <Navigate replace to="/login" />}
        >
          <Route index element={<Navigate replace to="dashboard" />} />
          {items.map(([path, title]) => (
            <Route
              key={path}
              path={path}
              element={
                path === "members" ? (
                  <Members />
                ) : path === "requests" ? (
                  <Requests />
                ) : path === "plans" || path === "settings" ? (
                  <Pricing fees={path === "settings"} />
                ) : (
                  <Page title={title} />
                )
              }
            />
          ))}
          {Object.entries(details).map(([path, title]) => (
            <Route
              key={path}
              path={path}
              element={
                path.startsWith("members/") && !path.endsWith("/card") ? (
                  <Members />
                ) : (
                  <Page title={title} />
                )
              }
            />
          ))}
          <Route path="*" element={<Missing />} />
        </Route>
        <Route path="*" element={<Missing />} />
      </Routes>
    </Suspense>
  );
}
function Missing() {
  return (
    <div className="content">
      <h1>404 · Page not found</h1>
      <Link className="text-blue-400" to="/">
        Return home
      </Link>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <HashRouter>
    <App />
    <Toaster theme="dark" />
  </HashRouter>,
);
