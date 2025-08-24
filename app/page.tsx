"use client";

import { useMemo, useState, useEffect, useRef } from "react";
import { DEFAULT_SELECTED_KEYS } from "@/app/lib/models";
import { useAuth } from "@/app/contexts/AuthContext";
import { supabase } from "@/app/lib/supabase";
import LoginForm from "@/app/components/LoginForm";
import AuthDebug from "@/app/components/AuthDebug";

// Clean, professional model icons
const ModelIcons: Record<string, string> = {
  "openai/gpt-4o": "🤖",
  "anthropic/claude-3.5-sonnet": "🧠",
  "google/gemini-2.5-flash-lite-preview-06-17": "💎",
  "deepseek/deepseek-chat": "🔍",
  "meta-llama/llama-3.1-405b-instruct:free": "🦙",
  "meta-llama/llama-3.1-405b-instruct": "🦙",
  "mistralai/mistral-nemo:free": "🌪️",
  "mistralai/mistral-nemo": "🌪️",
  "google/gemma-2-9b-it:free": "💎",
  "google/gemma-2-9b-it": "💎",
  "qwen/qwen-2.5-72b-instruct:free": "🔮",
  "qwen/qwen-2.5-72b-instruct": "🔮",
  "mistralai/mistral-7b-instruct:free": "🌪️",
  "mistralai/mistral-7b-instruct": "🌪️",
};

type ApiResult = {
  key: string;
  label: string;
  output?: string;
  error?: string;
};

function prettyModelLabel(id: string): string {
  try {
    const [vendor, name] = id.split("/");
    if (!vendor || !name) return id;
    const vendorPretty = vendor.replace(/\b([a-z])/g, (m) => m.toUpperCase());
    const namePretty = name.replace(/[-_]/g, " ").replace(/\b([a-z])/g, (m) => m.toUpperCase());
    return `${vendorPretty}: ${namePretty}`;
  } catch {
    return id;
  }
}

function playClickTone() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g);
    g.connect(ctx.destination);
    o.frequency.value = 440;
    o.type = "sine";
    g.gain.setValueAtTime(0.05, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
    o.start();
    o.stop(ctx.currentTime + 0.1);
  } catch {}
}

function vendorFromKey(key: string) {
  if (key.includes("/")) return key.split("/")[0].toLowerCase();
  return "other";
}

function getVendorColor(vendor: string) {
  switch (vendor) {
    case "openai":
      return "border-blue-500 bg-blue-50 dark:bg-blue-950/20";
    case "anthropic":
      return "border-purple-500 bg-purple-50 dark:bg-purple-950/20";
    case "google":
      return "border-teal-500 bg-teal-50 dark:bg-teal-950/20";
    case "deepseek":
      return "border-green-500 bg-green-50 dark:bg-green-950/20";
    default:
      return "border-gray-500 bg-gray-50 dark:bg-gray-950/20";
  }
}

function getVendorGradient(vendor: string) {
  switch (vendor) {
    case "openai":
      return "from-blue-500 to-blue-600";
    case "anthropic":
      return "from-purple-500 to-purple-600";
    case "google":
      return "from-teal-500 to-teal-600";
    case "deepseek":
      return "from-green-500 to-green-600";
    default:
      return "from-gray-500 to-gray-600";
  }
}

export default function Home() {
  const { user, loading: authLoading, signOut } = useAuth();
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [prompt, setPrompt] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [resultsByKey, setResultsByKey] = useState<Record<string, ApiResult>>({});
  const [pickedBestKey, setPickedBestKey] = useState<string | null>(null);
  const [isClient, setIsClient] = useState<boolean>(false);

  const [isSpeechSupported, setIsSpeechSupported] = useState<boolean>(false);
  const [isListening, setIsListening] = useState<boolean>(false);
  const recognitionRef = useRef<any>(null);

  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const dragKeyRef = useRef<string | null>(null);

  type RemoteModel = { 
    id: string; 
    name: string; 
    pricingType: 'free' | 'paid' | 'free_limited'; 
    vendor: string; 
    context?: number; 
    usage: number;
    pricing?: Record<string, unknown>;
  };
  const [availableRemoteModels, setAvailableRemoteModels] = useState<RemoteModel[]>([]);
  const [query, setQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const [isDark, setIsDark] = useState<boolean>(true);
  const [showHistory, setShowHistory] = useState<boolean>(false);

  // History state
  const [history, setHistory] = useState<Array<{
    id: string;
    timestamp: number;
    prompt: string;
    results: Record<string, ApiResult>;
    selectedModels: string[];
  }>>([]);

  useEffect(() => {
    setIsClient(true);
    setSelectedKeys(DEFAULT_SELECTED_KEYS);
    
    // Load theme preference
    try {
      const stored = localStorage.getItem("theme");
      let initialDark = true;
      if (stored === "dark") initialDark = true;
      else if (stored === "light") initialDark = false;
      else initialDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
      setIsDark(initialDark);
      document.documentElement.classList.toggle("dark", initialDark);
    } catch {}
    
    // Load history from localStorage
    try {
      const storageKey = user ? `aiboard_history_${user.id}` : "aiboard_history";
      const storedHistory = localStorage.getItem(storageKey);
      if (storedHistory) {
        const parsedHistory = JSON.parse(storedHistory);
        setHistory(parsedHistory);
      }
    } catch (error) {
      console.error("Failed to load history:", error);
    }
  }, []);

  useEffect(() => {
    if (!isClient) return;
    
    // Check for speech recognition support
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const isSupported = Boolean(SpeechRecognition);
    console.log("🎤 Speech recognition support check:", isSupported);
    setIsSpeechSupported(isSupported);
    
    if (!isSupported) {
      console.warn("🎤 Speech recognition not supported in this browser");
    }
    fetch("/api/models")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.statusText)))
      .then((json) => {
        const data = (json?.data || []) as any[];
        const mapped: RemoteModel[] = data.map((m) => {
          const pricing = m?.pricing || {};
          const promptCost = Number(pricing?.prompt ?? pricing?.input ?? NaN);
          const completionCost = Number(pricing?.completion ?? pricing?.output ?? NaN);
          
          // Determine pricing type
          let pricingType: 'free' | 'paid' | 'free_limited' = 'paid';
          
          // Check if both prompt and completion costs are exactly 0 (completely free)
          if (promptCost === 0 && completionCost === 0) {
            pricingType = 'free';
          } else if (isNaN(promptCost) && isNaN(completionCost)) {
            // If pricing is not available, assume paid
            pricingType = 'paid';
          } else if (promptCost > 0 || completionCost > 0) {
            // Check if it has any free tier (one of the costs is 0)
            const hasFreeTier = promptCost === 0 || completionCost === 0;
            pricingType = hasFreeTier ? 'free_limited' : 'paid';
          }
          
          const vendor = (m.id?.split("/")?.[0] || "").toLowerCase();
          const context = Number(m?.context_length ?? m?.context ?? NaN);
          const usage = (m?.counts?.prompt_count || 0) + (m?.counts?.completion_count || 0);
          return { 
            id: m.id, 
            name: m.name || prettyModelLabel(m.id), 
            pricingType, 
            vendor, 
            context: isNaN(context) ? undefined : context, 
            usage,
            pricing: m?.pricing
          };
        });
        setAvailableRemoteModels(mapped);
      })
      .catch(() => {});
    return () => { try { recognitionRef.current?.stop?.(); } catch {}; recognitionRef.current = null; setIsListening(false); };
  }, [isClient, user]);

  const modelsByKey = useMemo(() => {
    const map: Record<string, { label: string }> = {};
    // Create map from remote models
    for (const m of availableRemoteModels) {
      map[m.id] = { label: prettyModelLabel(m.id) };
    }
    return map;
  }, [availableRemoteModels]);

  const mergedOptions = useMemo(() => {
    // Only use remote models from OpenRouter, remove local models
    const remotes = availableRemoteModels
      .map((m) => ({ 
        key: m.id, 
        label: prettyModelLabel(m.id), 
        vendor: m.vendor || "other", 
        title: `${m.name}${m.context ? ` • Context ${m.context}` : ""} • ${m.pricingType === 'free' ? 'Free' : m.pricingType === 'free_limited' ? 'Free (Limited)' : 'Paid'}`, 
        pricingType: m.pricingType, 
        usage: m.usage 
      }));
    return remotes.filter((o) => o.label.toLowerCase().includes(query.toLowerCase()));
  }, [availableRemoteModels, query]);

  const groupedOptions = useMemo(() => {
    const selectedGroup: typeof mergedOptions = [];
    const groups: Record<string, typeof mergedOptions> = {};
    for (const opt of mergedOptions) {
      if (selectedKeys.includes(opt.key)) selectedGroup.push(opt);
      else {
        const v = opt.vendor || "other";
        if (!groups[v]) groups[v] = [];
        groups[v].push(opt);
      }
    }
    selectedGroup.sort((a, b) => a.label.localeCompare(b.label));
    for (const v in groups) groups[v].sort((a, b) => b.usage - a.usage);
    return { selectedGroup, groups };
  }, [mergedOptions, selectedKeys]);

  const toggleModel = (key: string) => {
    setSelectedKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [key, ...prev]));
    playClickTone();
  };

  const stopListening = () => { try { recognitionRef.current?.stop?.(); } catch {}; setIsListening(false); };

  const toggleListening = () => {
    console.log("Toggle listening called, isSpeechSupported:", isSpeechSupported, "isListening:", isListening);
    
    if (!isSpeechSupported) {
      alert("Speech recognition is not supported in your browser. Please use Chrome, Edge, or Safari.");
      return;
    }
    
    if (isListening) { 
      console.log("Stopping listening...");
      stopListening(); 
      return; 
    }
    
    try {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRecognition) {
        alert("Speech recognition is not available in your browser.");
        return;
      }
      
      console.log("Creating speech recognition instance...");
      const rec = new SpeechRecognition();
      rec.lang = "en-US";
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;
      
      rec.onstart = () => {
        console.log("🎤 Speech recognition started successfully");
        setIsListening(true);
      };
      
      rec.onresult = (event: any) => {
        console.log("🎤 Speech result received:", event);
        let finalTranscript = "";
        
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          console.log("Result:", result.isFinal ? "FINAL" : "INTERIM", result[0].transcript);
          
          if (result.isFinal) {
            finalTranscript += result[0].transcript;
          }
        }
        
        if (finalTranscript) {
          console.log("🎤 Final transcript:", finalTranscript);
          setPrompt((p) => {
            const newPrompt = `${p}${p && !p.endsWith(" ") ? " " : ""}${finalTranscript}`;
            console.log("🎤 Updated prompt:", newPrompt);
            return newPrompt;
          });
          stopListening();
        }
      };
      
      rec.onerror = (event: any) => {
        console.error("🎤 Speech recognition error:", event.error, event);
        let errorMessage = "Speech recognition error";
        if (event.error === 'not-allowed') {
          errorMessage = "Please allow microphone access to use voice input.";
        } else if (event.error === 'no-speech') {
          errorMessage = "No speech detected. Please try again.";
        } else if (event.error === 'audio-capture') {
          errorMessage = "No microphone found. Please check your microphone.";
        } else if (event.error === 'network') {
          errorMessage = "Network error. Please check your internet connection.";
        } else if (event.error === 'aborted') {
          errorMessage = "Speech recognition was aborted.";
        }
        console.error("🎤 Error message:", errorMessage);
        alert(errorMessage);
        setIsListening(false);
      };
      
      rec.onend = () => {
        console.log("🎤 Speech recognition ended");
        setIsListening(false);
      };
      
      recognitionRef.current = rec;
      console.log("🎤 Starting speech recognition...");
      rec.start();
      
    } catch (error) {
      console.error("🎤 Error starting speech recognition:", error);
      alert("Failed to start speech recognition. Please try again.");
      setIsListening(false);
    }
  };

  const speakText = (key: string, text?: string) => { if (!text) return; try { window.speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = 1.02; u.pitch = 1.0; const vs = window.speechSynthesis.getVoices(); const pref = vs.find((v) => /Google|Microsoft|Jenny|US|UK/i.test(v.name)); if (pref) u.voice = pref; u.onend = () => setSpeakingKey((c) => (c === key ? null : c)); setSpeakingKey(key); window.speechSynthesis.speak(u); } catch {} };
  const stopSpeaking = () => { try { window.speechSynthesis.cancel(); } catch {}; setSpeakingKey(null); };

  const resetModel = (key: string) => {
    setResultsByKey((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const submitPrompt = async () => {
    if (!prompt.trim() || selectedKeys.length === 0) return; 
    if (isListening) stopListening(); 
    setIsLoading(true); 
    setPickedBestKey(null); 
    setResultsByKey({});
    playClickTone();
    
    try {
      const resp = await fetch("/api/compare", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt, modelKeys: selectedKeys }) });
      if (!resp.ok) { const text = await resp.text(); throw new Error(text || `HTTP ${resp.status}`); }
      const data: { results: ApiResult[] } = await resp.json(); 
      const map: Record<string, ApiResult> = {}; 
      for (const r of data.results) map[r.key] = r; 
      setResultsByKey(map); 
      
      // Save to history
      saveToHistory(prompt, map, selectedKeys);
      
      playClickTone();
      if (navigator?.vibrate) navigator.vibrate(8);
    } catch (e) {
      console.error(e); 
      const map: Record<string, ApiResult> = {}; 
      for (const key of selectedKeys) { 
        const label = modelsByKey[key]?.label || prettyModelLabel(key); 
        map[key] = { key, label, error: e instanceof Error ? e.message : "Unknown error" }; 
      } 
      setResultsByKey(map);
    } finally { setIsLoading(false); }
  };

  const copyToClipboard = async (text: string) => { try { await navigator.clipboard.writeText(text); playClickTone(); if (navigator?.vibrate) navigator.vibrate(6); } catch {} };

  // History functions
  const saveToHistory = (prompt: string, results: Record<string, ApiResult>, selectedModels: string[]) => {
    const historyItem = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      timestamp: Date.now(),
      prompt,
      results,
      selectedModels
    };
    
    const newHistory = [historyItem, ...history.slice(0, 49)]; // Keep last 50 items
    setHistory(newHistory);
    
    try {
      // Save to localStorage with user prefix if authenticated
      const storageKey = user ? `aiboard_history_${user.id}` : "aiboard_history";
      localStorage.setItem(storageKey, JSON.stringify(newHistory));
    } catch (error) {
      console.error("Failed to save history:", error);
    }
  };

  const loadFromHistory = (historyItem: typeof history[0]) => {
    setPrompt(historyItem.prompt);
    setSelectedKeys(historyItem.selectedModels);
    setResultsByKey(historyItem.results);
    setShowHistory(false);
    playClickTone();
  };

  const deleteHistoryItem = (id: string) => {
    const newHistory = history.filter(item => item.id !== id);
    setHistory(newHistory);
    
    try {
      const storageKey = user ? `aiboard_history_${user.id}` : "aiboard_history";
      localStorage.setItem(storageKey, JSON.stringify(newHistory));
    } catch (error) {
      console.error("Failed to delete history item:", error);
    }
  };

  const clearHistory = () => {
    if (confirm("Are you sure you want to clear all history?")) {
      setHistory([]);
      try {
        const storageKey = user ? `aiboard_history_${user.id}` : "aiboard_history";
        localStorage.removeItem(storageKey);
      } catch (error) {
        console.error("Failed to clear history:", error);
      }
      playClickTone();
    }
  };

  // Show loading while auth is initializing
  if (authLoading || !isClient) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-slate-800 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin text-4xl mb-4">⚡</div>
          <div className="text-lg text-slate-600 dark:text-slate-400">Loading AiBoard...</div>
        </div>
      </div>
    );
  }

  // Show login form if not authenticated and Supabase is configured
  if (!user && supabase) {
    return <LoginForm />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-slate-800">
      <div className="mx-auto w-full max-w-7xl p-6 sm:p-8">
        {/* Header */}
        <header className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-gradient-to-r from-blue-500 to-purple-600 rounded-xl flex items-center justify-center text-white text-2xl font-bold">
                ⚡
              </div>
              <div>
                <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100">
                  AiBoard
                </h1>
                <p className="text-slate-600 dark:text-slate-400">Compare multiple AI models side by side</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-sm text-slate-600 dark:text-slate-400 hidden sm:block">
                Welcome, {user?.email || 'Guest'}
              </div>
              <button
                onClick={() => setShowHistory(!showHistory)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                title="View history"
              >
                📚 History ({history.length})
              </button>
              <button
                onClick={() => { const next = !isDark; setIsDark(next); try { localStorage.setItem("theme", next ? "dark" : "light"); } catch {}; document.documentElement.classList.toggle("dark", next); }}
                className="p-2 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                title="Toggle theme"
              >
                {isDark ? "☀" : "🌙"}
              </button>
              <button
                onClick={() => { if (confirm("Reset to default models?")) { playClickTone(); setSelectedKeys(DEFAULT_SELECTED_KEYS); } }}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                title="Reset to defaults"
              >
                Reset
              </button>
              {user && (
                <button
                  onClick={() => { if (confirm("Sign out?")) { signOut(); } }}
                  className="px-4 py-2 rounded-lg border border-red-300 dark:border-red-600 text-red-700 dark:text-red-200 hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors"
                  title="Sign out"
                >
                  Sign Out
                </button>
              )}
            </div>
          </div>

          {/* Model Selector */}
          <div className="bg-white dark:bg-slate-800 rounded-xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="flex items-center gap-3">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span className="text-slate-600 dark:text-slate-400 font-medium">{selectedKeys.length} models selected</span>
              </div>
              <div className="relative w-full sm:flex-1">
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onFocus={() => setDropdownOpen(true)}
                  onBlur={() => setTimeout(() => setDropdownOpen(false), 150)}
                  placeholder="Search and select AI models..."
                  className="w-full rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 px-4 py-3 text-slate-900 dark:text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                />
                {dropdownOpen && (
                  <div className="absolute z-50 mt-2 w-full max-h-80 overflow-auto rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 shadow-lg">
                    {groupedOptions.selectedGroup.length > 0 && (
                      <div className="p-3 border-b border-slate-200 dark:border-slate-700">
                        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-2">Selected Models</div>
                        <div className="space-y-1">
                          {groupedOptions.selectedGroup.map((opt) => (
                            <label key={opt.key} className="flex items-center justify-between gap-3 p-2 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer" title={opt.title}>
                              <div className="flex items-center gap-3">
                                <input type="checkbox" className="w-4 h-4 accent-blue-500" checked={selectedKeys.includes(opt.key)} onChange={() => toggleModel(opt.key)} />
                                <span className="text-lg">{ModelIcons[opt.key] || '✨'}</span>
                                <span className="text-slate-900 dark:text-slate-100 font-medium">{opt.label}</span>
                              </div>
                              <span className={`text-xs px-2 py-1 rounded-full ${
                                opt.pricingType === 'free' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' : 
                                opt.pricingType === 'free_limited' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200' : 
                                'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                              }`}>
                                {opt.pricingType === 'free' ? 'Free' : opt.pricingType === 'free_limited' ? 'Free (Limited)' : 'Paid'}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                    {(["openai","anthropic","google","deepseek","other"] as const).map((vendorKey) => {
                      const list = (groupedOptions.groups[vendorKey] || []) as { key: string; label: string; title: string, pricingType: 'free' | 'paid' | 'free_limited' }[];
                      if (!list || list.length === 0) return null;
                      return (
                        <div key={vendorKey} className="p-3">
                          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-2">{vendorKey}</div>
                          <div className="space-y-1">
                            {list.map((opt) => (
                              <label key={opt.key} className="flex items-center justify-between gap-3 p-2 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer" title={opt.title}>
                                <div className="flex items-center gap-3">
                                  <input type="checkbox" className="w-4 h-4 accent-blue-500" checked={selectedKeys.includes(opt.key)} onChange={() => toggleModel(opt.key)} />
                                  <span className="text-lg">{ModelIcons[opt.key] || '✨'}</span>
                                  <span className="text-slate-900 dark:text-slate-100 font-medium">{opt.label}</span>
                                </div>
                                <span className={`text-xs px-2 py-1 rounded-full ${
                                  opt.pricingType === 'free' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' : 
                                  opt.pricingType === 'free_limited' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200' : 
                                  'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                                }`}>
                                  {opt.pricingType === 'free' ? 'Free' : opt.pricingType === 'free_limited' ? 'Free (Limited)' : 'Paid'}
                                </span>
                              </label>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* History Panel */}
        {showHistory && (
          <div className="mb-6 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
            <div className="p-4 border-b border-slate-200 dark:border-slate-700">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Conversation History</h2>
                <div className="flex items-center gap-2">
                  <button
                    onClick={clearHistory}
                    className="px-3 py-1 text-sm text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-lg transition-colors"
                    title="Clear all history"
                  >
                    🗑️ Clear All
                  </button>
                  <button
                    onClick={() => setShowHistory(false)}
                    className="px-3 py-1 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                  >
                    ✕ Close
                  </button>
                </div>
              </div>
            </div>
            <div className="max-h-96 overflow-y-auto">
              {history.length === 0 ? (
                <div className="p-8 text-center text-slate-500 dark:text-slate-400">
                  <div className="text-4xl mb-4">📚</div>
                  <div className="text-lg font-medium mb-2">No conversations yet</div>
                  <div className="text-sm">Your search history will appear here</div>
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-700">
                  {history.map((item) => (
                    <div key={item.id} className="p-4 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-sm text-slate-500 dark:text-slate-400">
                              {new Date(item.timestamp).toLocaleString()}
                            </span>
                            <span className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-2 py-1 rounded-full">
                              {item.selectedModels.length} models
                            </span>
                          </div>
                          <div className="text-slate-800 dark:text-slate-200 font-medium mb-2 line-clamp-2">
                            {item.prompt}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => loadFromHistory(item)}
                              className="px-3 py-1 bg-blue-500 hover:bg-blue-600 text-white text-sm rounded-lg transition-colors"
                            >
                              🔄 Load
                            </button>
                            <button
                              onClick={() => copyToClipboard(item.prompt)}
                              className="px-3 py-1 text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 text-sm rounded-lg transition-colors"
                            >
                              📋 Copy
                            </button>
                            <button
                              onClick={() => deleteHistoryItem(item.id)}
                              className="px-3 py-1 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/20 text-sm rounded-lg transition-colors"
                            >
                              🗑️ Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Input Section */}
        <section className="mb-8">
          <div className="bg-white dark:bg-slate-800 rounded-xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm">
            <div className="flex items-center gap-4 mb-4">
              <div className="text-2xl">💭</div>
              <h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100">Ask your question</h2>
            </div>
            <div className="flex items-end gap-4">
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={isListening ? "Listening... Speak now!" : "Enter your question here and get responses from all selected AI models..."}
                className={`flex-1 rounded-lg bg-slate-50 dark:bg-slate-900 border px-4 py-3 text-slate-900 dark:text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all resize-none ${
                  isListening 
                    ? 'border-red-400 bg-red-50 dark:bg-red-950/20' 
                    : 'border-slate-300 dark:border-slate-600'
                }`}
                rows={3}
              />
              <div className="flex flex-col gap-2">
                <button
                  onClick={submitPrompt}
                  disabled={!prompt.trim() || selectedKeys.length === 0}
                  className="px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-600 text-white font-semibold rounded-lg hover:from-blue-600 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm hover:shadow-md"
                >
                  Search
                </button>
                <button
                  onClick={toggleListening}
                  disabled={!isSpeechSupported}
                  className={`px-4 py-2 rounded-lg border-2 transition-all ${
                    isListening 
                      ? 'border-red-400 text-red-600 bg-red-50 dark:bg-red-950/20 animate-pulse' 
                      : 'border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                  title={isSpeechSupported ? "Click to start voice input" : "Voice input not supported in this browser"}
                >
                  {isListening ? '🔴 Listening...' : '🎤 Voice'}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Results Grid - Single Row */}
        <section>
          {selectedKeys.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {selectedKeys.map((key) => {
                const res = resultsByKey[key];
                const isPicked = pickedBestKey === key;
                const label = modelsByKey[key]?.label || prettyModelLabel(key);
                const isWaiting = isLoading && !res;
                const hasError = Boolean(res?.error);
                const icon = ModelIcons[key] || "✨";
                const vendor = vendorFromKey(key);
                const vendorColor = getVendorColor(vendor);
                const vendorGradient = getVendorGradient(vendor);

                return (
                  <div
                    key={key}
                    draggable
                    onDragStart={() => (dragKeyRef.current = key)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => { 
                      const dragKey = dragKeyRef.current; 
                      if (!dragKey || dragKey === key) return; 
                      setSelectedKeys((prev) => { 
                        const from = prev.indexOf(dragKey); 
                        const to = prev.indexOf(key); 
                        if (from === -1 || to === -1) return prev; 
                        const next = [...prev]; 
                        next.splice(to, 0, next.splice(from, 1)[0]); 
                        return next; 
                      }); 
                      dragKeyRef.current = null; 
                    }}
                    className={`bg-white dark:bg-slate-800 rounded-xl border-2 ${vendorColor} shadow-sm hover:shadow-md transition-all duration-300 cursor-grab`}
                  >
                    {/* Header */}
                    <div className="p-4 border-b border-slate-200 dark:border-slate-700">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-3">
                          <div className="text-2xl">{icon}</div>
                          <h3 className="font-semibold text-slate-800 dark:text-slate-100">{label}</h3>
                          {isPicked && <span className="text-yellow-500 text-xl">👑</span>}
                        </div>
                        <div className="cursor-grab select-none text-slate-400" title="Drag to reorder">⠿</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button 
                          className="text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 text-sm px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors" 
                          title="Copy response" 
                          onClick={() => copyToClipboard(res?.output || "")}
                        >
                          📋 Copy
                        </button>
                        {speakingKey === key ? (
                          <button 
                            className="text-red-600 hover:text-red-700 text-sm px-2 py-1 rounded hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors" 
                            title="Stop audio" 
                            onClick={() => stopSpeaking()}
                          >
                            🔴 Stop
                          </button>
                        ) : (
                          <button 
                            className="text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 text-sm px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors" 
                            title="Play audio" 
                            onClick={() => speakText(key, res?.output)}
                          >
                            🔊 Play
                          </button>
                        )}
                        <button 
                          className="text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 text-sm px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors" 
                          title="Reset" 
                          onClick={() => resetModel(key)}
                        >
                          ↻ Reset
                        </button>
                        <button 
                          className="ml-auto px-3 py-1 bg-gradient-to-r ${vendorGradient} text-white text-sm rounded-lg hover:opacity-90 transition-opacity" 
                          title="Mark as best" 
                          onClick={() => setPickedBestKey(pickedBestKey === key ? null : key)}
                        >
                          {isPicked ? 'Best ✓' : 'Pick Best'}
                        </button>
                      </div>
                    </div>

                    {/* Content */}
                    <div className="p-4 h-80 flex flex-col">
                      <div className="flex-1 overflow-auto rounded-lg bg-slate-50 dark:bg-slate-900 p-4 border border-slate-200 dark:border-slate-700">
                        {isWaiting && (
                          <div className="flex items-center justify-center h-full">
                            <div className="text-center text-slate-500 dark:text-slate-400">
                              <div className="animate-spin text-2xl mb-2">⚡</div>
                              <div>Generating response...</div>
                            </div>
                          </div>
                        )}
                        {!isWaiting && hasError && (
                          <div className="p-3 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-300 text-sm">
                            <div className="flex items-center gap-2 mb-2">
                              <span className="text-red-500">⚠️</span>
                              <span className="font-medium">Use a different model</span>
                            </div>
                            <div className="text-xs text-red-600 dark:text-red-400">
                              {res?.error?.includes('rate-limited') ? 'This model is temporarily busy. Try another model or wait a moment.' :
                               res?.error?.includes('not a valid model') ? 'This model is not available right now.' :
                               res?.error?.includes('quota') ? 'This model has reached its usage limit.' :
                               'This model encountered an error. Please try a different one.'}
                            </div>
                          </div>
                        )}
                        {!isWaiting && !hasError && (
                          <div className="text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap text-sm">
                            {res?.output || (
                              <div className="text-slate-500 dark:text-slate-400 italic flex items-center gap-2">
                                <div className="text-xl">💭</div>
                                <span>Enter a question to see the response...</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
      <AuthDebug />
    </div>
  );
}
