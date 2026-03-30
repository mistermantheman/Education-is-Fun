import React, { useState, useEffect, useRef, useCallback } from "react";
import { ArrowLeft, ArrowRight, RotateCw, History as HistoryIcon, Shield, Globe } from "lucide-react";
import logoSrc from "@assets/Untitled_design__1_-removebg-preview_1774910637723.png";
import { format } from "date-fns";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const PHRASES = [
  "This website is in beta so you may encounter bugs.",
  "Join the Discord for new updates!",
  "Version 0.1 (Just Started!)",
  "We will avenge all the blocked sites..",
];

function randomPhrase(): string {
  return PHRASES[Math.floor(Math.random() * PHRASES.length)];
}

type HistoryItem = {
  url: string;
  timestamp: number;
};

export default function App() {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phrase, setPhrase] = useState<string>(() => randomPhrase());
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

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'PROXY_NAVIGATE' && event.data.url) {
        navigateTo(event.data.url, true);
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [navigateTo]);

  const proxyUrl = currentUrl ? `/api/proxy?url=${encodeURIComponent(currentUrl)}` : "";

  return (
    <div className="flex flex-col min-h-screen w-full bg-background text-foreground dark font-sans">
      <header className="flex-none flex items-center gap-2 px-4 py-3 bg-card border-b border-border shadow-sm z-10">
        <div className="flex items-center gap-1">
          <Button 
            variant="ghost" 
            size="icon" 
            className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
            onClick={goBack}
            disabled={historyIndex <= 0}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Button 
            variant="ghost" 
            size="icon" 
            className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
            onClick={goForward}
            disabled={historyIndex >= history.length - 1}
          >
            <ArrowRight className="h-4 w-4" />
          </Button>
          <Button 
            variant="ghost" 
            size="icon" 
            className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
            onClick={refresh}
            disabled={!currentUrl}
          >
            <RotateCw className="h-4 w-4" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 max-w-4xl mx-auto flex items-center px-4">
          <div className="relative w-full group">
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground z-10 pointer-events-none transition-colors group-focus-within:text-primary">
              {inputValue.startsWith('https://') ? <Shield className="h-4 w-4 text-primary" /> : <Globe className="h-4 w-4" />}
            </div>
            <Input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Search or enter URL..."
              className="w-full pl-9 pr-4 h-10 bg-muted/30 border-border/50 focus-visible:ring-1 focus-visible:ring-primary focus-visible:border-primary focus-visible:bg-muted/50 font-mono text-sm transition-all duration-200 shadow-inner rounded-md"
            />
          </div>
        </form>

        <div className="flex items-center gap-2">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors">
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
                        className={`group flex flex-col gap-1 p-3 rounded-md cursor-pointer transition-colors ${isCurrent ? 'bg-primary/10 border border-primary/20' : 'bg-muted/30 hover:bg-muted/80'}`}
                        onClick={() => {
                          setHistoryIndex(originalIndex);
                          setInputValue(item.url);
                          setIsLoading(true);
                        }}
                      >
                        <div className={`font-mono text-xs truncate w-full ${isCurrent ? 'text-primary' : 'text-foreground'}`} title={item.url}>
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

      {isLoading && (
        <div className="h-0.5 w-full bg-background absolute top-[65px] z-20 overflow-hidden">
          <div className="h-full bg-primary w-1/3 animate-progress" />
        </div>
      )}

      <main className="flex-1 relative bg-[#09090b] overflow-hidden">
        {!currentUrl ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center animate-in fade-in duration-500">
            <img src={logoSrc} alt="Education is Fun logo" className="w-32 h-32 object-contain mb-4 drop-shadow-lg" />
            <h1 className="text-2xl font-semibold mb-2 tracking-tight text-purple-400">Education is Fun</h1>
            <p className="text-white max-w-md text-sm leading-relaxed">
              {phrase}
            </p>
          </div>
        ) : error ? (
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
            className="w-full h-full border-none bg-white"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-top-navigation"
            onLoad={() => setIsLoading(false)}
            onError={() => {
              setIsLoading(false);
              setError("Failed to connect to the proxy.");
            }}
            title="Proxy View"
          />
        )}
      </main>
    </div>
  );
}
