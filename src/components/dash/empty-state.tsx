"use client";

import { Button } from "@/components/ui/button";
import { Bot, MessageCircle, Sparkles, Wand2 } from "lucide-react";

const suggestions = [
  { icon: Wand2, label: "Draft a sales email", prompt: "Draft a friendly sales email introducing our product." },
  { icon: Sparkles, label: "Brainstorm a feature", prompt: "Help me brainstorm a new feature for our app." },
  { icon: MessageCircle, label: "Explain a concept", prompt: "Explain transformers in plain English." },
];

export function EmptyState({
  onNewChat,
  onPickAgent,
}: {
  onNewChat: () => void;
  onPickAgent: () => void;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-10 px-6 py-12">
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="dash-monogram size-14 flex items-center justify-center">
          <Bot className="size-7" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Welcome back
        </h1>
        <p className="max-w-md text-sm text-muted-foreground">
          Start a new conversation, pick up where you left off, or pick an agent to chat with.
        </p>
      </div>

      <div className="grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-3">
        {suggestions.map(({ icon: Icon, label, prompt }) => (
          <button
            key={label}
            onClick={onNewChat}
            className="dash-tile group flex flex-col items-start gap-2 p-4 text-left"
            title={prompt}
          >
            <Icon className="size-4 text-primary transition" />
            <span className="text-sm font-semibold tracking-tight">{label}</span>
            <span className="line-clamp-2 text-xs text-muted-foreground">{prompt}</span>
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        <Button onClick={onNewChat} className="dash-press rounded-full px-5">
          <MessageCircle className="size-4" /> New chat
        </Button>
        <Button
          variant="outline"
          onClick={onPickAgent}
          className="dash-press rounded-full px-5"
        >
          <Bot className="size-4" /> Pick an agent
        </Button>
      </div>
    </div>
  );
}
