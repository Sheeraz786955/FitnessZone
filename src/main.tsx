import "./features/members.css";
import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "./style.css";
import { createRoot } from "react-dom/client";
import { lazy, Suspense, useEffect } from "react";
import {
  createHashRouter,
  RouterProvider,
  Routes,
  Route,
  Navigate,
  Link,
} from "react-router-dom";
import { Toaster } from "sonner";
const Public = lazy(() =>
  import("./pages/public/Public").then((x) => ({ default: x.Public })),
);
import SettingsGuard from "./features/SettingsGuard";
const Settings = lazy(() => import("./pages/admin/Settings"));
const Backup = lazy(() => import("./pages/admin/Backup"));
import { useApp, warnSize } from "./stores/app";
import { downloadRaw } from "./services/storage";
import { items, details } from "./routes/items";
import { Button, Loading, ErrorMessage } from "./components/ui";
const Admin = lazy(() => import("./layouts/Admin"));
const Pricing = lazy(() => import("./pages/admin/Pricing"));
const Members = lazy(() => import("./pages/admin/Members"));
const Requests = lazy(() => import("./pages/admin/Requests"));
const Finance = lazy(() => import("./pages/admin/Finance"));
const Trainers = lazy(() => import("./pages/admin/Trainers"));
const Salaries = lazy(() => import("./pages/admin/Salaries"));
const Dashboard = lazy(() => import("./pages/admin/Dashboard"));
const Reports = lazy(() => import("./pages/admin/Reports"));
const Notifications = lazy(() => import("./pages/admin/Notifications"));
const Print = lazy(() => import("./pages/admin/Print"));
function App() {
  const { auth, error, data } = useApp();
  useEffect(() => {
    if (data) document.title = data.settings.gymName;
  }, [data?.settings.gymName]);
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
          "/": "Home",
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
          {items.map(([path]) => (
            <Route
              key={path}
              path={path}
              element={
                path === "dashboard" ? (
                  <Dashboard />
                ) : path === "reports" ? (
                  <Reports />
                ) : path === "notifications" ? (
                  <Notifications />
                ) : path === "trainers" ? (
                  <Trainers />
                ) : path === "salaries" ? (
                  <Salaries />
                ) : ["subscriptions", "payments", "dues", "renewals"].includes(
                    path,
                  ) ? (
                  <Finance key={path} mode={path} />
                ) : path === "members" ? (
                  <Members />
                ) : path === "requests" ? (
                  <Requests />
                ) : path === "plans" || path === "settings" ? (
                  <SettingsGuard key={path}>
                    {path === "settings" ? <Settings /> : <Pricing />}
                  </SettingsGuard>
                ) : path === "backup" ? (
                  <Backup />
                ) : (
                  <Missing />
                )
              }
            />
          ))}
          {Object.entries(details).map(([path, title]) => (
            <Route
              key={path}
              path={path}
              element={
                path.endsWith("/card") || path.endsWith("/receipt") ? (
                  <Print card={path.endsWith("/card")} />
                ) : path === "trainers/:id" ? (
                  <Trainers />
                ) : (
                  <Members />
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
const router = createHashRouter([{ path: "*", element: <App /> }]);
createRoot(document.getElementById("root")!).render(
  <>
    <RouterProvider router={router} />
    <Toaster theme="dark" />
  </>,
);
