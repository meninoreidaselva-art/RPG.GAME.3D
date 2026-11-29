import { useEffect, useRef, useState } from "react";
import {
  ClerkProvider,
  SignIn,
  SignUp,
  Show,
  useClerk,
} from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { shadcn } from "@clerk/themes";
import { Sword, Shield, Sparkles, LogIn, UserPlus } from "lucide-react";
import { Switch, Route, Redirect, Link, useLocation, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import PwaInstallButton from "@/components/PwaInstallButton";
import NotFound from "@/pages/not-found";
import Home from "@/pages/home";

const queryClient = new QueryClient();
const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
// The managed proxy is served by the API service in production. Development
// intentionally talks to Clerk's development FAPI directly, even when the
// auto-provisioned proxy variable is present in the workspace environment.
const clerkProxyUrl = import.meta.env.PROD
  ? import.meta.env.VITE_CLERK_PROXY_URL
  : undefined;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

if (!clerkPubKey) {
  throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY");
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/favicon.svg`,
    socialButtonsPlacement: "top" as const,
    socialButtonsVariant: "blockButton" as const,
  },
  variables: {
    colorPrimary: "#06b6d4",
    colorForeground: "#f8fafc",
    colorMutedForeground: "#94a3b8",
    colorDanger: "#fb7185",
    colorBackground: "#09090b",
    colorInput: "#09090b",
    colorInputForeground: "#f8fafc",
    colorNeutral: "#334155",
    fontFamily: "Inter, sans-serif",
    borderRadius: "0.75rem",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "bg-zinc-950 rounded-2xl w-[440px] max-w-full overflow-hidden border border-cyan-500/20",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle: "text-white font-mono tracking-wider",
    headerSubtitle: "text-slate-400",
    socialButtonsBlockButtonText: "text-white",
    formFieldLabel: "text-slate-300",
    footerActionLink: "text-cyan-400 hover:text-cyan-300",
    footerActionText: "text-slate-400",
    dividerText: "text-slate-500",
    identityPreviewEditButton: "text-cyan-400",
    formFieldSuccessText: "text-emerald-400",
    alertText: "text-rose-300",
    logoBox: "bg-transparent",
    logoImage: "max-h-10",
    socialButtonsBlockButton: "bg-slate-900 border border-slate-700 hover:bg-slate-800",
    formButtonPrimary: "bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold",
    formFieldInput: "bg-zinc-950 border-slate-700 text-white",
    footerAction: "bg-transparent",
    dividerLine: "bg-slate-800",
    alert: "bg-rose-950/40 border-rose-500/40",
    otpCodeFieldInput: "bg-zinc-950 border-slate-700 text-white",
    formFieldRow: "text-white",
    main: "bg-transparent",
  },
};

function PublicLanding() {
  return (
    <main className="min-h-[100dvh] bg-black text-white relative overflow-hidden flex items-center justify-center px-5 py-12">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[30rem] h-[30rem] rounded-full bg-cyan-500/10 blur-[120px]" />
        <div className="absolute bottom-0 right-0 w-80 h-80 rounded-full bg-violet-600/10 blur-[100px]" />
      </div>
      <div className="relative z-10 max-w-3xl w-full text-center">
        <div className="mx-auto mb-7 w-20 h-20 rounded-3xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center shadow-2xl shadow-cyan-500/10">
          <Sword className="w-10 h-10 text-cyan-300" />
        </div>
        <p className="text-cyan-400 font-mono text-xs tracking-[0.35em] uppercase mb-3">Uma aventura espera</p>
        <h1 className="text-4xl sm:text-6xl font-black font-mono tracking-tight bg-gradient-to-r from-cyan-300 via-white to-violet-300 bg-clip-text text-transparent">
          UMA AVENTURA ONDE O SOL NÃO ALCANÇA
        </h1>
        <p className="mt-5 text-slate-400 max-w-xl mx-auto text-base sm:text-lg leading-relaxed">
          Explore mundos perigosos, evolua sua classe, conquiste troféus e dispute a arena PvP.
          Crie sua conta para salvar sua jornada.
        </p>
        <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/sign-up" className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500 px-6 py-3 font-mono font-bold text-slate-950 transition-colors hover:bg-cyan-400">
            <UserPlus className="w-4 h-4" /> CRIAR CONTA
          </Link>
          <Link href="/sign-in" className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-6 py-3 font-mono font-bold text-white transition-colors hover:bg-slate-800">
            <LogIn className="w-4 h-4" /> ENTRAR
          </Link>
          <PwaInstallButton />
        </div>
        <div className="mt-14 grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
          <Feature icon={<Sword />} title="Batalhas" text="Enfrente inimigos e chefes." />
          <Feature icon={<Shield />} title="Evolução" text="Escolha sua classe e fique mais forte." />
          <Feature icon={<Sparkles />} title="Conquistas" text="Descubra segredos como Bahiano." />
        </div>
      </div>
    </main>
  );
}

function Feature({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="text-cyan-400 mb-3 [&>svg]:w-5 [&>svg]:h-5">{icon}</div>
      <p className="font-mono font-bold text-sm">{title}</p>
      <p className="text-xs text-slate-500 mt-1 leading-relaxed">{text}</p>
    </div>
  );
}

function SignInPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-black px-4 py-8">
      <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} />
    </div>
  );
}

function SignUpPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-black px-4 py-8">
      <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />
    </div>
  );
}

function AccountBar() {
  const { signOut } = useClerk();
  const [hideDuringMobileGame, setHideDuringMobileGame] = useState(() => {
    const mobile =
      window.matchMedia("(pointer: coarse)").matches ||
      window.innerWidth <= 768 ||
      window.innerHeight <= 540;
    const standalone = window.matchMedia("(display-mode: standalone)").matches;
    return mobile && (window.innerWidth > window.innerHeight || standalone || Boolean(document.fullscreenElement));
  });

  useEffect(() => {
    const updateVisibility = () => {
      const mobile =
        window.matchMedia("(pointer: coarse)").matches ||
        window.innerWidth <= 768 ||
        window.innerHeight <= 540;
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        window.matchMedia("(display-mode: fullscreen)").matches;
      setHideDuringMobileGame(
        mobile &&
        (window.innerWidth > window.innerHeight || standalone || Boolean(document.fullscreenElement)),
      );
    };
    window.addEventListener("resize", updateVisibility);
    window.addEventListener("orientationchange", updateVisibility);
    document.addEventListener("fullscreenchange", updateVisibility);
    return () => {
      window.removeEventListener("resize", updateVisibility);
      window.removeEventListener("orientationchange", updateVisibility);
      document.removeEventListener("fullscreenchange", updateVisibility);
    };
  }, []);

  if (hideDuringMobileGame) return null;

  return (
    <div className="fixed z-[100] top-3 left-3 flex items-center gap-2">
      <PwaInstallButton compact />
      <button
        type="button"
        onClick={() => signOut({ redirectUrl: basePath || "/" })}
        data-testid="button-sign-out"
        className="rounded-lg border border-white/10 bg-black/70 px-3 py-1.5 text-[10px] uppercase tracking-widest text-white/60 backdrop-blur transition-colors hover:border-rose-500/40 hover:text-rose-300"
      >
        Sair da conta
      </button>
    </div>
  );
}

function HomeRedirect() {
  return (
    <>
      <Show when="signed-in">
        <Redirect to="/user-portal" />
      </Show>
      <Show when="signed-out">
        <PublicLanding />
      </Show>
    </>
  );
}

function UserPortal() {
  return (
    <>
      <Show when="signed-in">
        <Home />
        <AccountBar />
      </Show>
      <Show when="signed-out">
        <Redirect to="/" />
      </Show>
    </>
  );
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const client = useQueryClient();
  const previousUserId = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (previousUserId.current !== undefined && previousUserId.current !== userId) {
        client.clear();
      }
      previousUserId.current = userId;
    });
    return unsubscribe;
  }, [addListener, client]);

  return null;
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: { start: { title: "Bem-vindo de volta", subtitle: "Entre para continuar sua aventura" } },
        signUp: { start: { title: "Crie sua conta", subtitle: "Comece sua jornada em Uma Aventura Onde o Sol Não Alcança" } },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <ClerkQueryClientCacheInvalidator />
      <Switch>
        <Route path="/" component={HomeRedirect} />
        <Route path="/user-portal" component={UserPortal} />
        <Route path="/sign-in/*?" component={SignInPage} />
        <Route path="/sign-up/*?" component={SignUpPage} />
        <Route component={NotFound} />
      </Switch>
    </ClerkProvider>
  );
}

function App() {
  if (typeof document !== "undefined") document.documentElement.classList.add("dark");

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={basePath}>
          <ClerkProviderWithRoutes />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;