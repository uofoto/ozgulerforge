import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Router, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";

const rawBase = import.meta.env.BASE_URL || "/";
const routerBase =
  rawBase === "./" || rawBase === "/"
    ? ""
    : rawBase.replace(/\/$/, "");

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster position="top-right" />
          <Router base={routerBase}>
            <Switch>
              <Route path="/" component={Home} />
              <Route component={Home} />
            </Switch>
          </Router>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
