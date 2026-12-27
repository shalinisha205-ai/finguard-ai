import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Bot, Send, Trash2, Sparkles } from 'lucide-react';
import { Card, PageHeader, inputCls, btnPrimary, btnGhost } from '@/components/ui';
import { useData } from '@/context/DataContext';
import { answerFinBot, DEFAULT_SUGGESTIONS, initialMessages } from '@/lib/finbot';
import type { FinBotMessage } from '@/lib/types';

const STORAGE_KEY = 'finguard-finbot-history';

export default function FinBot() {
  const { transactions, budgets, goals, alerts, preferences } = useData();
  const [messages, setMessages] = useState<FinBotMessage[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved) as FinBotMessage[];
    } catch { /* ignore */ }
    return initialMessages();
  });
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40)));
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, typing]);

  function ask(text: string) {
    const q = text.trim();
    if (!q || typing) return;
    const userMsg: FinBotMessage = { role: 'user', content: q, timestamp: Date.now() };
    setMessages((m) => [...m, userMsg]);
    setInput('');
    setTyping(true);
    const answer = answerFinBot(q, {
      transactions, budgets, goals, alerts, currency: preferences.currency,
    });
    window.setTimeout(() => {
      setMessages((m) => [...m, { role: 'assistant', content: answer, timestamp: Date.now() }]);
      setTyping(false);
    }, 650);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    ask(input);
  }

  function clearChat() {
    setMessages(initialMessages());
  }

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col">
      <PageHeader
        title="FinBot Assistant"
        subtitle="Rule-based demo assistant — answers come from your real FinGuard data, not a live AI model"
        actions={<button onClick={clearChat} className={btnGhost}><Trash2 size={16} /> Clear conversation</button>}
      />

      <Card className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div ref={scrollRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`flex max-w-[85%] gap-2.5 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                {m.role === 'assistant' && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                    <Bot size={16} />
                  </div>
                )}
                <div className={`whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed ${m.role === 'user' ? 'rounded-tr-md bg-emerald-600 text-white' : 'rounded-tl-md bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'}`}>
                  {m.content}
                </div>
              </div>
            </div>
          ))}
          {typing && (
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-white"><Bot size={16} /></div>
              <div className="flex gap-1 rounded-2xl rounded-tl-md bg-slate-100 px-4 py-3.5 dark:bg-slate-800">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="h-2 w-2 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: `${i * 150}ms` }} />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-slate-100 p-4 dark:border-slate-800">
          <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
            {DEFAULT_SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => ask(s)}
                disabled={typing}
                className="shrink-0 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-emerald-400 hover:text-emerald-600 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                <Sparkles size={12} className="mr-1 inline text-emerald-500" />
                {s}
              </button>
            ))}
          </div>
          <form onSubmit={onSubmit} className="flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about your spending, budgets, goals…"
              className={inputCls}
            />
            <button type="submit" disabled={!input.trim() || typing} className={btnPrimary} aria-label="Send">
              <Send size={17} />
            </button>
          </form>
        </div>
      </Card>
    </div>
  );
}
