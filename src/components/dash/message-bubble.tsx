"use client";

import { useState } from "react";
import type { Message } from "@/lib/dash/types";
import { useDash } from "@/lib/dash/store";
import { retryAssistant } from "@/lib/dash/send";
import { cn } from "@/lib/utils";
import { MarkdownRenderer } from "@/components/markdown-renderer";
import { Bot, Copy, Check, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SelfCoinAvatar } from "./coin-avatar";
import { AgentWorking, Caret } from "./live";

export function MessageBubble({ message }: { message: Message }) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";
  const streaming = useDash((s) => s.chat.streaming);
  const streamingId = useDash((s) => s.chat.streamingMessageId);
  const deleteMessage = useDash((s) => s.deleteMessage);

  const isStreaming = streaming === "streaming" && streamingId === message.id;
  const hasText = !!message.content && message.content.trim().length > 0;
  const working =
    !isUser && !message.error && (isStreaming || message.pending) && !hasText;

  async function copy() {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className={cn("group flex gap-3", isUser && "flex-row-reverse")}>
      {isUser ? (
        <SelfCoinAvatar size={32} />
      ) : (
        <div
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-full",
            "dash-avatar text-muted-foreground",
            isStreaming && "dash-streaming"
          )}
        >
          <Bot className="size-4" />
        </div>
      )}

      <div className={cn("flex min-w-0 max-w-[85%] flex-col gap-1.5", isUser && "items-end")}>
        <div
          className={cn(
            "rounded-2xl px-4 py-3 text-sm leading-relaxed",
            isUser ? "dash-bubble-user" : "dash-bubble-assistant",
            message.error && "!border-destructive/40 !bg-destructive/10"
          )}
        >
          {isUser ? (
            <div className="whitespace-pre-wrap break-words">{message.content}</div>
          ) : working ? (
            <AgentWorking />
          ) : (
            <span className="dash-stream-text">
              <MarkdownRenderer content={message.content || ""} />
              {isStreaming && hasText && <Caret />}
            </span>
          )}
          {message.error && (
            <div className="mt-1.5 flex flex-col gap-1.5">
              <span className="text-xs text-destructive">{message.error}</span>
              <button
                onClick={() => retryAssistant(message.sessionId, message.id)}
                className="dash-press inline-flex w-fit items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-xs font-medium hover:bg-accent"
              >
                <RotateCcw className="size-3" /> Try again
              </button>
            </div>
          )}
        </div>

        <div
          className={cn(
            "flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100",
            isUser && "flex-row-reverse"
          )}
        >
          <Button size="icon" variant="ghost" className="size-6" onClick={copy} title="Copy">
            {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
          </Button>
          {!isUser && !isStreaming && (
            <Button
              size="icon"
              variant="ghost"
              className="size-6"
              title="Regenerate"
              onClick={() => retryAssistant(message.sessionId, message.id)}
            >
              <RotateCcw className="size-3" />
            </Button>
          )}
          <Button
            size="icon"
            variant="ghost"
            className="size-6"
            onClick={() => deleteMessage(message.sessionId, message.id)}
            title="Delete"
          >
            <Trash2 className="size-3" />
          </Button>
        </div>
      </div>
    </div>
  );
}
