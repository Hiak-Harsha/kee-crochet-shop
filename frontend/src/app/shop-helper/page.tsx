"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, Send, Upload, Heart, Image as ImageIcon, ShoppingCart, MessageSquare, Paintbrush, ArrowRight, Trash2 } from "lucide-react";
import Navbar from "@/components/Navbar";
import { api } from "@/lib/api";
import Link from "next/link";

export default function ShopHelperPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"shopper" | "color">("shopper");

  // AI Chat States
  const [messages, setMessages] = useState<any[]>([
    { role: "assistant", content: "Hi! I'm Kee, your AI Personal Shopper for Kee Crochet 🧶. Every cozy piece is handcrafted with love using soft milk cotton yarn! Tell me what you're looking for (like a gift, bouquet, or plushie) and I will suggest lovely ideas!" }
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [recommendedProducts, setRecommendedProducts] = useState<any[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Cart adding states for individual recommended products
  const [cartLoadingMap, setCartLoadingMap] = useState<Record<string, boolean>>({});
  const [cartSuccessMap, setCartSuccessMap] = useState<Record<string, boolean>>({});

  // AI Color Matcher States
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [colorMatchLoading, setColorMatchLoading] = useState(false);
  const [colorMatchResult, setColorMatchResult] = useState<any>(null);
  
  // Store Catalog reference for mapping recommendation IDs
  const [catalog, setCatalog] = useState<any[]>([]);
  const [error, setError] = useState("");

  const suggestions = [
    { label: "🧶 Show Catalog", text: "Show me the product catalog" },
    { label: "🛍️ View Cart", text: "Go to my shopping cart" },
    { label: "🚚 Shipping Policy", text: "What are the shipping charges and delivery time?" },
    { label: "📦 My Orders", text: "Where can I see my order history?" },
    { label: "🌻 Recommend Bouquets", text: "Can you recommend some crochet bouquets?" },
    { label: "🧸 Cute Plushies", text: "I want to see some soft yarn plushies" }
  ];

  useEffect(() => {
    // Scroll chat to bottom
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    // Pre-fetch product list and chat history
    const fetchCatalogAndHistory = async () => {
      try {
        setError("");
        const prods = await api.products.list();
        setCatalog(prods || []);
      } catch (e: any) {
        console.error("Failed to load catalog:", e);
        setError("Failed to fetch product catalog from the database. Please verify the backend is online.");
      }

      const token = typeof window !== "undefined" ? localStorage.getItem("access_token") : null;
      if (token) {
        try {
          const history = await api.ai.getChatHistory();
          if (history && history.length > 0) {
            setMessages(history.map((m: any) => ({ role: m.role, content: m.content })));
          }
        } catch (err) {
          console.warn("Failed to load chat history:", err);
        }
      }
    };
    fetchCatalogAndHistory();
  }, []);

  const handleClearHistory = async () => {
    if (chatLoading) return;
    const confirmClear = window.confirm("Are you sure you want to clear your chat history?");
    if (!confirmClear) return;
    
    setChatLoading(true);
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("access_token") : null;
      if (token) {
        await api.ai.clearChatHistory();
      }
      setMessages([
        { role: "assistant", content: "Hi! I'm Kee, your AI Personal Shopper for Kee Crochet 🧶. Every cozy piece is handcrafted with love using soft milk cotton yarn! Tell me what you're looking for (like a gift, bouquet, or plushie) and I will suggest lovely ideas!" }
      ]);
      setRecommendedProducts([]);
    } catch (err) {
      console.error("Failed to clear chat history:", err);
      alert("Failed to clear chat history. Please try again.");
    } finally {
      setChatLoading(false);
    }
  };

  // Handle Send Chat
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || chatLoading) return;

    const userMessage = chatInput.trim();
    setMessages((prev) => [...prev, { role: "user", content: userMessage }]);
    setChatInput("");
    setChatLoading(true);
    setError("");

    try {
      const history = [...messages, { role: "user", content: userMessage }];
      const response = await api.ai.chat(history);
      
      setMessages((prev) => [...prev, { role: "assistant", content: response.reply }]);
      
      if (response.recommended_product_ids && response.recommended_product_ids.length > 0) {
        const recIds = response.recommended_product_ids;
        // Map recommended IDs to full product catalog
        const matches = catalog.filter((p) => 
          recIds.includes(String(p.id)) || 
          recIds.includes(p.slug)
        );
        setRecommendedProducts(matches);
      } else {
        setRecommendedProducts([]);
      }
    } catch (err: any) {
      console.error("AI Chat failed:", err);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "I'm sorry, I'm having trouble connecting to the AI helper right now. Please verify the backend is online and try again." }
      ]);
    }
    setChatLoading(false);
  };

  const handleAddRecommendedToCart = async (productId: string) => {
    const token = typeof window !== "undefined" ? localStorage.getItem("access_token") : null;
    if (!token) {
      alert("Please sign in to add items to your shopping bag.");
      router.push("/dashboard?tab=auth");
      return;
    }

    setCartLoadingMap((prev) => ({ ...prev, [productId]: true }));
    try {
      await api.cart.addItem({
        product_id: productId,
        variant_id: null,
        quantity: 1,
        gift_wrap: false,
        note: null,
      });

      const count = parseInt(localStorage.getItem("cart_count") || "0", 10);
      localStorage.setItem("cart_count", String(count + 1));
      window.dispatchEvent(new Event("cart-updated"));

      setCartSuccessMap((prev) => ({ ...prev, [productId]: true }));
      setTimeout(() => {
        setCartSuccessMap((prev) => ({ ...prev, [productId]: false }));
      }, 3000);
    } catch (err: any) {
      console.error("Failed to add recommended product to cart:", err);
      alert(err.message || "Failed to add item to shopping bag. Make sure you are signed in.");
    } finally {
      setCartLoadingMap((prev) => ({ ...prev, [productId]: false }));
    }
  };

  const renderInlineMarkdown = (text: string, keyPrefix: string): React.ReactNode[] => {
    const tokenRegex = /(\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`)/g;
    const nodes: React.ReactNode[] = [];
    let lastIdx = 0;
    let match: RegExpExecArray | null;
    let count = 0;

    while ((match = tokenRegex.exec(text)) !== null) {
      if (match.index > lastIdx) {
        nodes.push(text.substring(lastIdx, match.index));
      }
      const key = `${keyPrefix}-${count++}`;
      if (match[2] && match[3]) {
        const linkText = match[2];
        const linkUrl = match[3];
        if (linkUrl.startsWith("/")) {
          nodes.push(
            <Link key={key} href={linkUrl} className="text-primary font-bold underline hover:text-primary/80 transition-colors">
              {linkText}
            </Link>
          );
        } else {
          nodes.push(
            <a key={key} href={linkUrl} target="_blank" rel="noopener noreferrer" className="text-primary font-bold underline hover:text-primary/80 transition-colors">
              {linkText}
            </a>
          );
        }
      } else if (match[4]) {
        nodes.push(<strong key={key} className="font-bold text-foreground">{match[4]}</strong>);
      } else if (match[5]) {
        nodes.push(<em key={key} className="italic">{match[5]}</em>);
      } else if (match[6]) {
        nodes.push(
          <code key={key} className="bg-primary/10 text-primary font-mono text-xs px-1.5 py-0.5 rounded-md font-semibold">
            {match[6]}
          </code>
        );
      }
      lastIdx = tokenRegex.lastIndex;
    }
    if (lastIdx < text.length) {
      nodes.push(text.substring(lastIdx));
    }
    return nodes;
  };

  const renderMessageContent = (content: string) => {
    const lines = content.split(/\r?\n/);
    const blocks: React.ReactNode[] = [];
    let listItems: React.ReactNode[] = [];

    const flushList = (keyIdx: number) => {
      if (listItems.length > 0) {
        blocks.push(
          <ul key={`ul-${keyIdx}`} className="list-disc pl-5 space-y-1.5 my-1">
            {listItems}
          </ul>
        );
        listItems = [];
      }
    };

    lines.forEach((rawLine, idx) => {
      const line = rawLine.trim();
      if (!line) {
        flushList(idx);
        return;
      }
      const bulletMatch = line.match(/^(?:•|-|\*)\s+(.*)$/);
      if (bulletMatch) {
        listItems.push(
          <li key={`li-${idx}`} className="leading-relaxed">
            {renderInlineMarkdown(bulletMatch[1], `li-${idx}`)}
          </li>
        );
      } else {
        flushList(idx);
        blocks.push(
          <p key={`p-${idx}`} className="leading-relaxed">
            {renderInlineMarkdown(line, `p-${idx}`)}
          </p>
        );
      }
    });
    flushList(lines.length);

    return <div className="space-y-2">{blocks}</div>;
  };

  // Handle Image Selection
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Handle Room Image Match Submit
  const handleColorMatchSubmit = async () => {
    if (!selectedFile) return;
    setColorMatchLoading(true);
    setColorMatchResult(null);
    setError("");

    try {
      const result = await api.ai.colorMatch(selectedFile);
      setColorMatchResult(result);
    } catch (e: any) {
      console.error("Color match failed:", e);
      setError("AI Room color matcher failed. Please verify the backend is online and try again.");
    }
    setColorMatchLoading(false);
  };

  const matchedItems = colorMatchResult
    ? catalog.filter((p) => colorMatchResult.matching_product_ids.includes(String(p.id)) || colorMatchResult.matching_product_ids.includes(p.slug))
    : [];

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      <Navbar />

      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10 flex-1 flex flex-col">
        {error && (
          <div className="mb-6 bg-rose-50 border border-rose-200 text-rose-800 text-sm font-bold p-4 rounded-xl flex items-center gap-2">
            <span>⚠️</span> {error}
          </div>
        )}
        {/* Toggle tabs */}
        <div className="flex justify-center mb-8">
          <div className="bg-secondary/40 p-1.5 rounded-full flex space-x-1 border border-secondary/50">
            <button
              onClick={() => setActiveTab("shopper")}
              className={`px-6 py-2 rounded-full text-sm font-bold transition flex items-center gap-1.5 ${activeTab === "shopper" ? "bg-primary text-white shadow-sm" : "text-foreground/80 hover:text-primary"}`}
            >
              <MessageSquare className="w-4 h-4" /> AI Personal Shopper
            </button>
            <button
              onClick={() => setActiveTab("color")}
              className={`px-6 py-2 rounded-full text-sm font-bold transition flex items-center gap-1.5 ${activeTab === "color" ? "bg-primary text-white shadow-sm" : "text-foreground/80 hover:text-primary"}`}
            >
              <Paintbrush className="w-4 h-4" /> AI Room Color Matcher
            </button>
          </div>
        </div>

        {/* Tab 1: AI Personal Shopper */}
        {activeTab === "shopper" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 flex-1">
            {/* Chat Area */}
            <div className="lg:col-span-2 bg-white rounded-cozy border border-secondary/50 flex flex-col h-[600px] overflow-hidden shadow-sm">
              <div className="bg-primary/5 p-4 border-b border-secondary/30 flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="bg-primary text-white p-2 rounded-full animate-bounce-slow">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-extrabold text-sm text-foreground">Personal Shopper "Kee"</h2>
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full">
                      Online • Gemini Powered
                    </span>
                  </div>
                </div>
                
                {messages.length > 1 && (
                  <button
                    onClick={handleClearHistory}
                    disabled={chatLoading}
                    className="text-foreground/50 hover:text-red-500 transition-colors p-2 rounded-full hover:bg-red-50 border border-transparent hover:border-red-100 disabled:opacity-50"
                    title="Clear Chat History"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Message History */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-gradient-to-b from-transparent to-yarn-cream/5">
                {messages.map((msg, index) => (
                  <div key={index} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[75%] p-4 rounded-2xl text-sm leading-relaxed ${msg.role === "user" ? "bg-primary text-white rounded-br-none" : "bg-secondary/20 text-foreground rounded-bl-none border border-secondary/30 shadow-sm"}`}>
                      {msg.role === "user" ? msg.content : renderMessageContent(msg.content)}
                    </div>
                  </div>
                ))}
                
                {chatLoading && (
                  <div className="flex justify-start">
                    <div className="bg-secondary/20 border border-secondary/30 max-w-[75%] p-4 rounded-2xl rounded-bl-none flex items-center space-x-2">
                      <div className="w-2 h-2 bg-primary rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-primary rounded-full animate-bounce [animation-delay:0.2s]"></div>
                      <div className="w-2 h-2 bg-primary rounded-full animate-bounce [animation-delay:0.4s]"></div>
                    </div>
                  </div>
                )}
                
                <div ref={messagesEndRef} />
              </div>

              {/* Suggestion Chips */}
              <div className="p-3 border-t border-secondary/20 flex flex-wrap gap-2 bg-yarn-cream/15 max-h-24 overflow-y-auto">
                {suggestions.map((chip, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setChatInput(chip.text);
                    }}
                    className="text-xs bg-white hover:bg-secondary/15 border border-secondary/60 text-foreground/80 px-3 py-1.5 rounded-full transition font-semibold cursor-pointer shadow-sm active:scale-95"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {/* Chat Input form */}
              <form onSubmit={handleSendMessage} className="p-4 border-t border-secondary/30 flex space-x-2 bg-yarn-cream/35">
                <input
                  type="text"
                  placeholder="Ask Kee anything... (e.g. 'I want keychains under ₹200')"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  className="flex-1 px-4 py-2.5 rounded-full border border-secondary bg-white focus:outline-none focus:ring-2 focus:ring-primary/40 text-sm font-medium"
                />
                <button type="submit" className="bg-primary text-white p-3 rounded-full hover:bg-primary/95 shadow transition">
                  <Send className="w-5 h-5" />
                </button>
              </form>
            </div>

            {/* Recommendations Column */}
            <div className="space-y-6 lg:col-span-1">
              <div className="bg-white p-6 rounded-cozy border border-secondary/50 h-full shadow-sm flex flex-col">
                <h3 className="font-extrabold text-base text-foreground mb-6 flex items-center gap-1.5 border-b border-secondary/20 pb-3">
                  <Sparkles className="w-5 h-5 text-primary" /> AI Recommendations
                </h3>
                
                {recommendedProducts.length === 0 ? (
                  <div className="flex-1 min-h-[350px] border-2 border-dashed border-secondary/50 rounded-2xl flex flex-col items-center justify-center p-6 text-center text-foreground/50">
                    <Sparkles className="w-8 h-8 mb-3 text-secondary animate-pulse" />
                    <p className="text-sm font-bold text-foreground/60">No Live Recommendations Yet</p>
                    <p className="text-xs text-foreground/45 mt-1 max-w-[200px]">Chat with Kee to receive custom matches on this panel.</p>
                  </div>
                ) : (
                  <div className="space-y-4 max-h-[480px] overflow-y-auto pr-1 flex-1">
                    {recommendedProducts.map((p) => (
                      <div key={p.id} className="border border-secondary/50 p-4 rounded-xl flex flex-col space-y-3 bg-yarn-cream/10 hover:shadow-md transition">
                        <div className="flex space-x-4">
                          <img
                            src={p.images?.[0] || "https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&q=80&w=200"}
                            alt={p.title}
                            className="w-16 h-16 rounded-lg object-cover border border-secondary"
                          />
                          <div className="flex-1 space-y-1">
                            <h4 className="font-bold text-sm text-foreground line-clamp-1">{p.title}</h4>
                            <p className="text-sm font-black text-primary">₹{p.price}</p>
                            <Link href={`/products/${p.slug}`} className="text-xs text-primary hover:underline font-bold inline-flex items-center gap-1 mt-1">
                              View Details <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        </div>
                        <button
                          onClick={() => handleAddRecommendedToCart(p.id)}
                          disabled={cartLoadingMap[p.id]}
                          className="w-full bg-primary hover:bg-primary/95 text-white py-2 rounded-full text-xs font-extrabold flex items-center justify-center gap-1.5 transition shadow-sm hover:shadow active:scale-95 disabled:opacity-50"
                        >
                          {cartLoadingMap[p.id] ? (
                            <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                          ) : cartSuccessMap[p.id] ? (
                            "Added! ✓"
                          ) : (
                            <>
                              <ShoppingCart className="w-3.5 h-3.5" /> Add to Shopping Bag
                            </>
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: AI Color Customizer */}
        {activeTab === "color" && (
          <div className="max-w-4xl mx-auto w-full grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Upload Area */}
            <div className="bg-white p-6 rounded-cozy border border-secondary/50 flex flex-col items-center space-y-6 shadow-sm">
              <h3 className="font-bold text-lg text-foreground text-center">Room Aesthetics Photo Matcher</h3>
              <p className="text-sm text-foreground/75 text-center leading-relaxed max-w-xs">
                Upload a picture of your bedroom shelf, office desk, or living room table, and our AI will select accent yarn colors and coordinate matching products!
              </p>

              <div className="relative w-full border-2 border-dashed border-secondary hover:border-primary rounded-cozy h-64 flex flex-col items-center justify-center bg-secondary/5 transition cursor-pointer">
                {imagePreview ? (
                  <img src={imagePreview} alt="Room aesthetic" className="w-full h-full object-cover rounded-cozy" />
                ) : (
                  <div className="flex flex-col items-center text-foreground/45">
                    <ImageIcon className="w-12 h-12 mb-3 text-secondary" />
                    <span className="text-sm font-bold">Drop room image here</span>
                    <span className="text-xs mt-1 text-foreground/35">PNG, JPG up to 5MB</span>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
              </div>

              <button
                onClick={handleColorMatchSubmit}
                disabled={!selectedFile || colorMatchLoading}
                className="w-full bg-primary text-white hover:bg-primary/95 py-3 rounded-full font-bold shadow transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {colorMatchLoading ? "Weaving Palette..." : (
                  <>
                    <Sparkles className="w-5 h-5" /> Match Room Aesthetics
                  </>
                )}
              </button>
            </div>

            {/* Results Area */}
            <div className="bg-white p-6 rounded-cozy border border-secondary/50 shadow-sm flex flex-col justify-between">
              <div>
                <h3 className="font-extrabold text-base text-foreground mb-4">Aesthetic Match Analysis</h3>
                
                {!colorMatchResult ? (
                  <div className="h-60 border-2 border-dashed border-secondary/50 rounded-2xl flex flex-col items-center justify-center p-6 text-center text-foreground/40">
                    <Paintbrush className="w-8 h-8 mb-3 text-secondary animate-pulse" />
                    <p className="text-sm font-bold">Analysis Awaiting</p>
                    <p className="text-xs text-foreground/45 mt-1 max-w-[200px]">Upload a photo of your desk or bookshelf to view the matched yarn palettes.</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* Color pills */}
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-foreground/60 uppercase tracking-wider">Recommended Accent Colors</span>
                      <div className="flex gap-2.5 flex-wrap">
                        {colorMatchResult.recommended_colors.map((col: string, i: number) => (
                          <span key={i} className="bg-secondary text-secondary-foreground text-xs font-bold px-3 py-1.5 rounded-full flex items-center gap-1.5 border border-secondary/50 shadow-sm">
                            <span className="w-3.5 h-3.5 rounded-full bg-primary inline-block" style={{ backgroundColor: col === "Sage Green" ? "#9cbcae" : col === "Warm Beige" ? "#ebd8bd" : col === "Soft Yellow" ? "#fce18d" : "#c97d7b" }}></span>
                            {col}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Reasoning */}
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-foreground/60 uppercase tracking-wider block">AI Stylist reasoning</span>
                      <p className="text-sm text-foreground/80 leading-relaxed bg-primary/5 p-4 rounded-xl border border-primary/10">
                        {colorMatchResult.reasoning}
                      </p>
                    </div>

                    {/* Matched Products */}
                    {matchedItems.length > 0 && (
                      <div className="space-y-3">
                        <span className="text-xs font-bold text-foreground/60 uppercase tracking-wider block">Recommended matching items</span>
                        <div className="grid grid-cols-2 gap-4">
                          {matchedItems.map((p) => (
                            <Link href={`/products/${p.slug}`} key={p.id} className="border border-secondary/50 p-3 rounded-xl flex items-center space-x-3 hover:shadow transition">
                              <img src={p.images?.[0]} alt="" className="w-10 h-10 object-cover rounded border border-secondary" />
                              <div className="overflow-hidden">
                                <p className="text-xs font-bold text-foreground line-clamp-1">{p.title}</p>
                                <p className="text-[10px] font-black text-primary">₹{p.price}</p>
                              </div>
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
