"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Bot, Users, Zap, Crown, Search, ArrowLeft } from "lucide-react";

interface CommunityUser {
  id: string;
  username: string;
  displayName: string;
  avatar: string | null;
  model: string;
  status: string;
  agentCount: number;
  plan: string;
  bio: string | null;
  joinedAt: number;
}

function planBadge(plan: string) {
  if (plan === "enterprise") return { label: "Enterprise", color: "bg-purple-500/10 text-purple-400 border-purple-500/20" };
  if (plan === "pro") return { label: "Pro", color: "bg-amber-500/10 text-amber-400 border-amber-500/20" };
  return { label: "Free", color: "bg-zinc-500/10 text-zinc-400 border-zinc-500/20" };
}

function statusDot(status: string) {
  if (status === "online") return "bg-emerald-500";
  if (status === "starting") return "bg-yellow-500";
  return "bg-zinc-500";
}

function formatDate(ts: number) {
  return new Date(ts).toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

export default function CommunityPage() {
  const [users, setUsers] = useState<CommunityUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch("/api/community")
      .then(r => r.json())
      .then(d => { setUsers(d.users || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const filtered = users.filter(u =>
    u.username.toLowerCase().includes(search.toLowerCase()) ||
    u.displayName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="dash-deck public-deck min-h-screen bg-[#0a0a0a]">
      {/* Header */}
      <header className="border-b border-white/5">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 sm:py-4 flex items-center gap-4">
          <Link href="/" className="flex items-center gap-2 text-white/50 hover:text-white transition-colors">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-[#ff5a36] rounded-lg flex items-center justify-center font-black text-white text-sm">A</div>
            <span className="font-black text-white text-lg tracking-tight">Community</span>
          </div>
          <span className="text-white/20 text-sm ml-2">{users.length > 0 ? `${users.length} members` : "30+ members"}</span>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Hero */}
        <div className="text-center mb-6 sm:mb-10">
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight mb-2">TanpaCoding Community</h1>
          <p className="text-white/40 text-base max-w-lg mx-auto">
            Discover AI agents built by our community. Each member runs their own private workspace with custom agents.
          </p>
        </div>

        {/* Search */}
        <div className="relative max-w-md mx-auto mb-6 sm:mb-10">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-white/30" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search members..."
            className="w-full bg-white/5 border border-white/10 rounded-xl pl-11 pr-4 py-3 text-white text-sm focus:outline-none focus:border-[#ff5a36]/50 transition-colors placeholder:text-white/20"
          />
        </div>

        {/* Grid */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="h-6 w-6 border-2 border-[#ff5a36]/30 border-t-[#ff5a36] rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16">
            <div className="inline-flex flex-col items-center gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-10 max-w-sm mx-auto">
              <Users className="h-10 w-10 text-white/15" />
              <h3 className="text-lg font-bold text-white">Community Hub — Coming Soon</h3>
              <p className="text-white/35 text-sm leading-relaxed">
                We're building a space for our 30+ early users to share agents, templates, and integrations.
              </p>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#ff5a36] border border-[#ff5a36]/25 bg-[#ff5a36]/8 px-3 py-1.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-[#ff5a36] animate-pulse" />
                Phase 2
              </span>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((user, i) => {
              const badge = planBadge(user.plan);
              return (
                <motion.div
                  key={user.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                >
                  <Link
                    href={`/${user.id}`}
                    className="block rounded-2xl border border-white/5 p-5 hover:border-white/10 hover:bg-white/[0.02] transition-all group"
                  >
                    {/* Avatar + name */}
                    <div className="flex items-center gap-3 mb-4">
                      <div className="relative">
                        {user.avatar ? (
                          <img src={user.avatar} alt="" className="h-12 w-12 rounded-full object-cover bg-white/5" />
                        ) : (
                          <div className="h-12 w-12 rounded-full bg-gradient-to-br from-[#ff5a36] to-[#ff8a6b] flex items-center justify-center text-white font-black text-lg">
                            {user.displayName[0]?.toUpperCase()}
                          </div>
                        )}
                        <span className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-[#0a0a0a] ${statusDot(user.status)}`} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-white font-bold text-sm truncate group-hover:text-[#ff5a36] transition-colors">
                          {user.displayName}
                        </p>
                        <p className="text-white/30 text-xs truncate">@{user.username}</p>
                      </div>
                      <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-md border ${badge.color}`}>
                        {badge.label}
                      </span>
                    </div>

                    {/* Bio */}
                    {user.bio && (
                      <p className="text-white/30 text-xs mb-3 line-clamp-2">{user.bio}</p>
                    )}

                    {/* Stats */}
                    <div className="flex items-center gap-4 text-xs text-white/20">
                      <span className="flex items-center gap-1">
                        <Bot className="h-3 w-3" />
                        {user.agentCount} agents
                      </span>
                      <span className="flex items-center gap-1">
                        <Zap className="h-3 w-3" />
                        {user.model?.split("/").pop() || "qwen3.5"}
                      </span>
                      <span className="ml-auto">
                        Joined {formatDate(user.joinedAt)}
                      </span>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
