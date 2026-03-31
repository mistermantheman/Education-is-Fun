import React, { useState, useEffect, useRef, useCallback } from "react";
import { ArrowLeft, ArrowRight, RotateCw, History as HistoryIcon, Shield, Globe, Gamepad2, Home, LayoutGrid } from "lucide-react";
import { SiDiscord, SiYoutube, SiGithub, SiNetflix } from "react-icons/si";
import { format } from "date-fns";
import logoSrc from "@assets/Untitled_design__1_-removebg-preview_1774910637723.png";
import game1v1Src from "@assets/unnamed_1774911764999.png";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const DYK_PHRASE = "Did you know that every time you open this site, a different phrase appears replacing this one?";
const DYK_FLAG = "eif_show_told_you";

const PHRASES = [
  "This website is in beta so you may encounter bugs.",
  "Join the Discord for new updates!",
  "Version 0.1 (Just Started!)",
  "We will avenge all the blocked sites..",
  "Unblockable.",
  "--. --- --- -.. / -... --- -..",
  "I HATE Lightspeed filtration system.",
  "Made by ***** ****, someone who knows the pain students go through when their favorite sites get blocked",
  "Adding New Stuff Soon!",
  "n#####-random dude for some reason..",
  DYK_PHRASE,
  "told you.",
  "alright is this enough phrases?",
];

function pickRandom(): string {
  return PHRASES[Math.floor(Math.random() * PHRASES.length)];
}

function getInitialPhrase(): string {
  try {
    if (localStorage.getItem(DYK_FLAG) === "true") {
      localStorage.removeItem(DYK_FLAG);
      return "told you.";
    }
  } catch {}
  return pickRandom();
}

function randomPhrase(): string {
  const p = pickRandom();
  try {
    if (p === DYK_PHRASE) {
      localStorage.setItem(DYK_FLAG, "true");
    }
  } catch {}
  return p;
}

type HistoryItem = {
  url: string;
  timestamp: number;
};

type HomeTab = "browse" | "games" | "apps";
type PlayingGame = "1v1lol" | null;

export default function App() {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phrase, setPhrase] = useState<string>(() => getInitialPhrase());
  const [homeTab, setHomeTab] = useState<HomeTab>("browse");
  const [playingGame, setPlayingGame] = useState<PlayingGame>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const currentUrl = historyIndex >= 0 && historyIndex < history.length ? history[historyIndex].url : "";

  const navigateTo = useCallback((url: string, push: boolean = true) => {
    let finalUrl = url.trim();
    if (!finalUrl) return;

    if (!finalUrl.includes(".") && !finalUrl.startsWith("http") && !finalUrl.includes("localhost")) {
      finalUrl = `https://www.google.com/search?q=${encodeURIComponent(finalUrl)}`;
    } else if (!finalUrl.startsWith("http://") && !finalUrl.startsWith("https://")) {
      finalUrl = `https://${finalUrl}`;
    }

    setInputValue(finalUrl);
    setIsLoading(true);
    setError(null);
    setPhrase(randomPhrase());
    setPlayingGame(null);

    if (push) {
      setHistory(prev => {
        const newHistory = prev.slice(0, historyIndex + 1);
        newHistory.push({ url: finalUrl, timestamp: Date.now() });
        setHistoryIndex(newHistory.length - 1);
        return newHistory;
      });
    }
  }, [historyIndex]);

  const goBack = () => {
    if (playingGame) {
      setPlayingGame(null);
      return;
    }
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      setHistoryIndex(newIndex);
      setInputValue(history[newIndex].url);
      setIsLoading(true);
      setPhrase(randomPhrase());
    }
  };

  const goForward = () => {
    if (historyIndex < history.length - 1) {
      const newIndex = historyIndex + 1;
      setHistoryIndex(newIndex);
      setInputValue(history[newIndex].url);
      setIsLoading(true);
      setPhrase(randomPhrase());
    }
  };

  const refresh = () => {
    if (playingGame && iframeRef.current) {
      iframeRef.current.src = iframeRef.current.src;
      return;
    }
    if (currentUrl) {
      setIsLoading(true);
      if (iframeRef.current) {
        iframeRef.current.src = iframeRef.current.src;
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigateTo(inputValue);
  };

  const handleHomeSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const input = form.elements.namedItem("homeSearch") as HTMLInputElement;
    if (input?.value) navigateTo(input.value);
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === "PROXY_NAVIGATE" && event.data.url) {
        navigateTo(event.data.url, true);
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [navigateTo]);

  const proxyUrl = currentUrl ? `/api/proxy?url=${encodeURIComponent(currentUrl)}` : "";

  const showingBrowser = !playingGame && !!currentUrl;
  const showingGame = !!playingGame;
  const showingHome = !playingGame && !currentUrl;

  return (
    <div className="flex flex-col min-h-screen w-full bg-background text-foreground dark font-sans">
      {/* ── Top browser bar ── */}
      <header className="flex-none flex items-center gap-2 px-4 py-3 bg-card border-b border-border shadow-sm z-10">
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
            onClick={goBack}
            disabled={!playingGame && historyIndex <= 0}
            data-testid="button-back"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
            onClick={goForward}
            disabled={playingGame !== null || historyIndex >= history.length - 1}
            data-testid="button-forward"
          >
            <ArrowRight className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
            onClick={refresh}
            disabled={!currentUrl && !playingGame}
            data-testid="button-refresh"
          >
            <RotateCw className="h-4 w-4" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 max-w-4xl mx-auto flex items-center px-4">
          <div className="relative w-full group">
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground z-10 pointer-events-none transition-colors group-focus-within:text-primary">
              {inputValue.startsWith("https://") ? (
                <Shield className="h-4 w-4 text-primary" />
              ) : (
                <Globe className="h-4 w-4" />
              )}
            </div>
            <Input
              type="text"
              value={inputValue}
              onChange={e => setInputValue(e.target.value)}
              placeholder="Search or enter URL..."
              data-testid="input-url"
              className="w-full pl-9 pr-4 h-10 bg-muted/30 border-border/50 focus-visible:ring-1 focus-visible:ring-primary focus-visible:border-primary focus-visible:bg-muted/50 font-mono text-sm transition-all duration-200 shadow-inner rounded-md"
            />
          </div>
        </form>

        <div className="flex items-center gap-1">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors" data-testid="button-history">
                <HistoryIcon className="h-4 w-4" />
              </Button>
            </SheetTrigger>
            <SheetContent className="w-[300px] sm:w-[400px] bg-card border-l-border p-0 flex flex-col font-sans">
              <SheetHeader className="p-4 border-b border-border">
                <SheetTitle className="text-left flex items-center gap-2 text-foreground">
                  <HistoryIcon className="h-5 w-5 text-primary" />
                  Browsing History
                </SheetTitle>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {history.length === 0 ? (
                  <div className="text-center text-muted-foreground mt-10 text-sm">
                    No history yet. Start browsing!
                  </div>
                ) : (
                  [...history].reverse().map((item, idx) => {
                    const originalIndex = history.length - 1 - idx;
                    const isCurrent = originalIndex === historyIndex;
                    return (
                      <div
                        key={item.timestamp + idx}
                        data-testid={`row-history-${originalIndex}`}
                        className={`flex flex-col gap-1 p-3 rounded-md cursor-pointer transition-colors ${isCurrent ? "bg-primary/10 border border-primary/20" : "bg-muted/30 hover:bg-muted/80"}`}
                        onClick={() => {
                          setHistoryIndex(originalIndex);
                          setInputValue(item.url);
                          setIsLoading(true);
                          setPlayingGame(null);
                        }}
                      >
                        <div className={`font-mono text-xs truncate w-full ${isCurrent ? "text-primary" : "text-foreground"}`} title={item.url}>
                          {item.url}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {format(item.timestamp, "MMM d, h:mm a")}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </header>

      {/* ── Loading bar ── */}
      {isLoading && (
        <div className="h-0.5 w-full bg-background absolute top-[65px] z-20 overflow-hidden">
          <div className="h-full bg-primary w-1/3 animate-progress" />
        </div>
      )}

      {/* ── Main content ── */}
      <main className="flex-1 relative bg-[#09090b] overflow-hidden">

        {/* Playing a game */}
        {showingGame && (
          <div className="absolute inset-0 flex flex-col">
            <div className="flex items-center gap-3 px-4 py-2 bg-card border-b border-border">
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground hover:text-foreground gap-2"
                onClick={() => setPlayingGame(null)}
                data-testid="button-back-to-games"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Games
              </Button>
              <span className="text-sm text-muted-foreground font-mono">1v1.lol</span>
            </div>
            <iframe
              ref={iframeRef}
              src="/games/1v1.html"
              className="flex-1 w-full border-none"
              allow="fullscreen"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-top-navigation"
              title="1v1.lol"
            />
          </div>
        )}

        {/* Browsing a proxied page */}
        {showingBrowser && (
          <>
            {error ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center animate-in fade-in">
                <div className="text-destructive mb-4">
                  <Shield className="h-12 w-12 mx-auto opacity-50" />
                </div>
                <h2 className="text-xl font-medium mb-2 text-foreground">Failed to load page</h2>
                <p className="text-muted-foreground text-sm">{error}</p>
                <Button onClick={refresh} variant="outline" className="mt-6 border-border hover:bg-muted">
                  Try Again
                </Button>
              </div>
            ) : (
              <iframe
                ref={iframeRef}
                src={proxyUrl}
                className="absolute inset-0 w-full h-full border-none bg-white"
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-top-navigation"
                onLoad={() => setIsLoading(false)}
                onError={() => {
                  setIsLoading(false);
                  setError("Failed to connect to the proxy.");
                }}
                title="Proxy View"
              />
            )}
          </>
        )}

        {/* Home screen */}
        {showingHome && (
          <div className="absolute inset-0 flex flex-col animate-in fade-in duration-500">

            {/* Hero section */}
            <div className="flex flex-col items-center justify-center pt-14 pb-8 px-6 text-center">
              <img src={logoSrc} alt="Education is Fun logo" className="w-28 h-28 object-contain mb-3 drop-shadow-lg" />
              <h1 className="text-3xl font-semibold mb-1 tracking-tight" style={{ color: "#9900ff" }}>Education is Fun</h1>
              <p className="text-white text-sm mb-8">{phrase}</p>

              {/* Big glowing search bar */}
              <form onSubmit={handleHomeSearch} className="w-full max-w-2xl">
                <div className="relative group">
                  <div className="absolute -inset-0.5 rounded-xl bg-purple-500/40 blur-md group-focus-within:bg-purple-500/70 transition-all duration-300 pointer-events-none" />
                  <div className="relative flex items-center">
                    <Globe className="absolute left-5 h-5 w-5 text-purple-400 pointer-events-none z-10 group-focus-within:text-purple-300 transition-colors" />
                    <input
                      name="homeSearch"
                      type="text"
                      placeholder="Search or enter URL..."
                      data-testid="input-home-search"
                      className="w-full pl-14 pr-6 py-4 rounded-xl bg-[#13131a] border border-purple-500/50 text-white placeholder-purple-300/40 text-base font-mono focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-500/30 transition-all duration-200 shadow-[0_0_20px_rgba(168,85,247,0.15)] focus:shadow-[0_0_35px_rgba(168,85,247,0.35)]"
                    />
                    <button
                      type="submit"
                      data-testid="button-home-go"
                      className="absolute right-3 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium transition-colors duration-150"
                    >
                      Go
                    </button>
                  </div>
                </div>
              </form>
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-1 px-6 border-b border-border/40">
              <button
                data-testid="tab-browse"
                onClick={() => setHomeTab("browse")}
                className={`flex items-center gap-2 px-5 py-3 text-sm font-medium transition-all border-b-2 ${
                  homeTab === "browse"
                    ? "border-purple-500 text-purple-400"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <Home className="h-4 w-4" />
                Browse
              </button>
              <button
                data-testid="tab-games"
                onClick={() => setHomeTab("games")}
                className={`flex items-center gap-2 px-5 py-3 text-sm font-medium transition-all border-b-2 ${
                  homeTab === "games"
                    ? "border-purple-500 text-purple-400"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <Gamepad2 className="h-4 w-4" />
                Games
              </button>
              <button
                data-testid="tab-apps"
                onClick={() => setHomeTab("apps")}
                className={`flex items-center gap-2 px-5 py-3 text-sm font-medium transition-all border-b-2 ${
                  homeTab === "apps"
                    ? "border-purple-500 text-purple-400"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
                Apps
              </button>
            </div>

            {/* Tab content */}
            <div className="flex-1 overflow-y-auto p-8">
              {homeTab === "browse" && (
                <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground text-sm">
                  Enter a URL or search term above to start browsing.
                </div>
              )}

              {homeTab === "games" && (
                <div className="max-w-4xl mx-auto">
                  <h2 className="text-lg font-semibold text-white mb-6">Games</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                    {/* 1v1.lol tile */}
                    <button
                      data-testid="tile-game-1v1lol"
                      onClick={() => setPlayingGame("1v1lol")}
                      className="group relative flex flex-col rounded-xl overflow-hidden bg-[#13131a] border border-white/5 hover:border-purple-500/40 transition-all duration-200 hover:scale-105 hover:shadow-[0_0_20px_rgba(168,85,247,0.25)] focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                    >
                      <div className="aspect-square overflow-hidden">
                        <img
                          src={game1v1Src}
                          alt="1v1.lol"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                        />
                      </div>
                      <div className="px-3 py-2 text-left">
                        <span className="text-white text-xs font-medium">1v1.lol</span>
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {homeTab === "apps" && (
                <div className="max-w-4xl mx-auto">
                  <h2 className="text-lg font-semibold text-white mb-6">Apps</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">

                    {/* Discord */}
                    <button
                      data-testid="tile-app-discord"
                      onClick={() => navigateTo("https://discord.com")}
                      className="group flex flex-col rounded-xl overflow-hidden bg-[#13131a] border border-white/5 hover:border-purple-500/40 transition-all duration-200 hover:scale-105 hover:shadow-[0_0_20px_rgba(168,85,247,0.25)] focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                    >
                      <div className="aspect-square flex items-center justify-center bg-[#5865F2]">
                        <SiDiscord className="text-white w-14 h-14" />
                      </div>
                      <div className="px-3 py-2 text-left">
                        <span className="text-white text-xs font-medium">Discord</span>
                      </div>
                    </button>

                    {/* YouTube */}
                    <button
                      data-testid="tile-app-youtube"
                      onClick={() => navigateTo("https://youtube.com")}
                      className="group flex flex-col rounded-xl overflow-hidden bg-[#13131a] border border-white/5 hover:border-purple-500/40 transition-all duration-200 hover:scale-105 hover:shadow-[0_0_20px_rgba(168,85,247,0.25)] focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                    >
                      <div className="aspect-square flex items-center justify-center bg-[#FF0000]">
                        <SiYoutube className="text-white w-14 h-14" />
                      </div>
                      <div className="px-3 py-2 text-left">
                        <span className="text-white text-xs font-medium">Youtube</span>
                      </div>
                    </button>

                    {/* Netflix */}
                    <button
                      data-testid="tile-app-netflix"
                      onClick={() => navigateTo("https://www.netflix.com")}
                      className="group flex flex-col rounded-xl overflow-hidden bg-[#13131a] border border-white/5 hover:border-purple-500/40 transition-all duration-200 hover:scale-105 hover:shadow-[0_0_20px_rgba(168,85,247,0.25)] focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                    >
                      <div className="aspect-square flex items-center justify-center bg-black">
                        <SiNetflix className="text-[#E50914] w-14 h-14" />
                      </div>
                      <div className="px-3 py-2 text-left">
                        <span className="text-white text-xs font-medium">Netflix</span>
                      </div>
                    </button>

                    {/* GitHub */}
                    <button
                      data-testid="tile-app-github"
                      onClick={() => navigateTo("https://github.com")}
                      className="group flex flex-col rounded-xl overflow-hidden bg-[#13131a] border border-white/5 hover:border-purple-500/40 transition-all duration-200 hover:scale-105 hover:shadow-[0_0_20px_rgba(168,85,247,0.25)] focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                    >
                      <div className="aspect-square flex items-center justify-center bg-[#24292e]">
                        <SiGithub className="text-white w-14 h-14" />
                      </div>
                      <div className="px-3 py-2 text-left">
                        <span className="text-white text-xs font-medium">Github</span>
                      </div>
                    </button>

                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
