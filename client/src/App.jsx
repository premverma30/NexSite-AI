import { useCallback, useEffect } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import axios from "axios";
import Home from "./pages/Home";
import Dashboard from "./pages/Dashboard";
import Generate from "./pages/Generate";
import WebsiteEditor from "./pages/Editor";
import LiveSite from "./pages/LiveSite";
import Pricing from "./pages/Pricing";
import ErrorBoundary from "./components/ErrorBoundary";
import { setAuthStatus, setUserData } from "./redux/userSlice";
import { store } from "./redux/store";

export const serverUrl ="https://nexsite-ai.onrender.com";

let sessionRequest;
let sessionCheckId = 0;

const getCurrentUser = () => {
  if (!sessionRequest) {
    sessionRequest = axios
      .get(`${serverUrl}/api/auth/me`, {
        withCredentials: true,
        timeout: 15000,
      })
      .finally(() => {
        sessionRequest = null;
      });
  }

  return sessionRequest;
};

function AuthRouteSkeleton() {
  return (
    <main
      className="min-h-screen bg-[#040404] p-6 flex items-center justify-center"
      role="status"
      aria-label="Checking your session"
    >
      <div className="w-full max-w-5xl space-y-6 animate-pulse">
        <div className="h-10 w-48 rounded-lg bg-white/10" />
        <div className="h-56 rounded-2xl bg-white/5" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="h-28 rounded-xl bg-white/5" />
          <div className="h-28 rounded-xl bg-white/5" />
          <div className="h-28 rounded-xl bg-white/5" />
        </div>
      </div>
    </main>
  );
}

function ProtectedRoute({ children, onRetry }) {
  const { authStatus, userData } = useSelector((state) => state.user);
  const location = useLocation();
  const navigate = useNavigate();

  if (authStatus === "checking") {
    return <AuthRouteSkeleton />;
  }

  if (authStatus === "error") {
    return (
      <main className="min-h-screen bg-[#040404] text-white flex items-center justify-center p-6">
        <div className="max-w-md text-center">
          <p className="mb-5 text-zinc-300">
            We couldn&apos;t verify your session. Check your connection and try again.
          </p>
          <button
            className="rounded-lg bg-white px-5 py-2.5 font-semibold text-black"
            onClick={onRetry}
          >
            Retry
          </button>
          <button
            className="ml-3 rounded-lg border border-white/20 px-5 py-2.5 font-semibold text-white"
            onClick={() => navigate("/")}
          >
            Go home
          </button>
        </div>
      </main>
    );
  }

  if (authStatus !== "authenticated" || !userData) {
    return <Navigate to="/" replace state={{ from: location }} />;
  }

  return children;
}

function AppContent() {
  const dispatch = useDispatch();

  useEffect(() => {
    const interceptorId = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        const requestUrl = error.config?.url || "";
        const isPublicEndpoint =
          requestUrl.includes("/api/auth/me") ||
          requestUrl.includes("/api/auth/google") ||
          requestUrl.includes("/api/website/get-by-slug/");

        if (
          error.response?.status === 401 &&
          !isPublicEndpoint &&
          store.getState().user.authStatus === "authenticated"
        ) {
          dispatch(setUserData(null));
        }

        return Promise.reject(error);
      }
    );

    return () => axios.interceptors.response.eject(interceptorId);
  }, [dispatch]);

  const checkSession = useCallback(async () => {
    const checkId = ++sessionCheckId;
    dispatch(setAuthStatus("checking"));

    try {
      const response = await getCurrentUser();
      if (
        checkId !== sessionCheckId ||
        store.getState().user.authStatus !== "checking"
      ) {
        return;
      }

      dispatch(setUserData(response.data?.user || null));
    } catch (error) {
      if (
        checkId !== sessionCheckId ||
        store.getState().user.authStatus !== "checking"
      ) {
        return;
      }

      if (error.response?.status === 401) {
        dispatch(setUserData(null));
      } else {
        console.error("Session verification failed:", error);
        dispatch(setAuthStatus("error"));
      }
    }
  }, [dispatch]);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route
        path="/dashboard"
        element={<ProtectedRoute onRetry={checkSession}><Dashboard /></ProtectedRoute>}
      />
      <Route
        path="/generate"
        element={<ProtectedRoute onRetry={checkSession}><Generate /></ProtectedRoute>}
      />
      <Route
        path="/editor/:id"
        element={<ProtectedRoute onRetry={checkSession}><WebsiteEditor /></ProtectedRoute>}
      />
      <Route path="/site/:id" element={<LiveSite />} />
      <Route path="/pricing" element={<Pricing />} />
    </Routes>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AppContent />
      </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
