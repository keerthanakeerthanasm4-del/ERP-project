import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { createNexusAuth } from "./nexusAuth";

const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || "";

const MODE_TO_PATH = {
  home: "/",
  login: "/login",
  signup: "/register",
};

const MODE_TO_TITLE = {
  home: "Nexus ERP — Beyond boundaries",
  login: "Sign in — Nexus ERP",
  signup: "Create account — Nexus ERP",
};

const pathToMode = (path) => {
  const normalized = path.replace(/\/+$|^$/, "").toLowerCase();

  return normalized === "/login"
    ? "login"
    : normalized === "/register"
      ? "signup"
      : "home";
};

export default function Home({ saveLogin }) {
  const location = useLocation();
  const navigate = useNavigate();

  const frameRef = useRef(null);
  const controllerRef = useRef(null);
  const navigationRef = useRef(navigate);

  const mode = pathToMode(location.pathname);
  const modeRef = useRef(mode);

  const [frameSource] = useState(
    () => `${import.meta.env.BASE_URL}nexus/index.html#${mode}`
  );

  const [frameLoadCount, setFrameLoadCount] = useState(0);

  useEffect(() => {
    const oldTitle = document.title;

    return () => {
      document.title = oldTitle;
    };
  }, []);

  useEffect(() => {
    navigationRef.current = navigate;
    modeRef.current = mode;

    document.title = MODE_TO_TITLE[mode];

    const child = frameRef.current?.contentWindow;

    child?.nexusEntryUI?.setMode(mode);

    if (mode === "login") {
      controllerRef.current?.prepareGoogle();
    }
  }, [navigate, mode]);

  useEffect(() => {
    if (!frameLoadCount) return;

    const child = frameRef.current?.contentWindow;

    if (!child || !child.nexusEntryUI) return;

    const controller = createNexusAuth({
      saveLogin,

      navigate: (...args) =>
        navigationRef.current(...args),

      setStatus: (...args) =>
        child.nexusEntryUI?.setStatus(...args),

      googleClientId: GOOGLE_CLIENT_ID,
    });

    controllerRef.current = controller;

    const bridge = {
      login: controller.login,
      register: controller.register,
      google: controller.google,
      forgotPassword: controller.forgotPassword,

      navigate(nextMode) {
        const path = Object.hasOwn(MODE_TO_PATH, nextMode)
          ? MODE_TO_PATH[nextMode]
          : null;

        if (path && modeRef.current !== nextMode) {
          navigationRef.current(path);
        }
      },
    };

    child.nexusERPBridge = bridge;

    child.nexusEntryUI.setMode(modeRef.current);

    if (modeRef.current === "login") {
      controller.prepareGoogle();
    }

    return () => {
      controller.dispose();

      if (controllerRef.current === controller) {
        controllerRef.current = null;
      }

      if (child.nexusERPBridge === bridge) {
        delete child.nexusERPBridge;
      }
    };
  }, [frameLoadCount, saveLogin]);

  return (
    <iframe
      ref={frameRef}
      title="Nexus ERP — landing, login and create account"
      allow="autoplay"
      src={frameSource}
      onLoad={() => setFrameLoadCount((count) => count + 1)}
      style={{
        display: "block",
        position: "fixed",
        inset: 0,
        width: "100%",
        height: "100dvh",
        border: 0,
        background: "#100e18",
      }}
    />
  );
}
