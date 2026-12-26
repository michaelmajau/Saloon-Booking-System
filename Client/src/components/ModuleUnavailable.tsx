import { useEffect } from "react";
import { useRouteError } from "react-router-dom";

export default function ModuleUnavailable() {
  const error = useRouteError();
  useEffect(() => {
    if (!(error instanceof Error) ||
        !/failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module|unable to preload css/i.test(error.message)) {
      console.error(error);
      return;
    }
    // A deployment can retire hashed chunks while an older tab is still open.
    const key = "bookify:module-retry:" + location.pathname;
    try {
      if (!navigator.onLine || Date.now() - Number(sessionStorage.getItem(key)) < 60000) return;
      sessionStorage.setItem(key, String(Date.now()));
      location.reload();
    } catch {
      // Without session storage a manual retry avoids a reload loop.
    }
  }, [error]);

  return (
    <main className="grid min-h-[50vh] place-content-center gap-4 p-8 text-center text-[#35231E]">
      <h1 className="font-serif text-3xl">This page couldn’t load</h1>
      <p>Check your connection and try again.</p>
      <button className="mx-auto bg-[#70263E] px-6 py-3 text-white" onClick={() => location.reload()}>
        Reload page
      </button>
    </main>
  );
}
