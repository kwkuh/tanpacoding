"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { motion } from "motion/react";
import { Bot, Users, Zap, ArrowLeft, Calendar, Globe, Shield, Clock } from "lucide-react";

interface ProfileUser {
  id: string;
  username: string;
  displayName: string;
  avatar: string | null;
  model: string;
  status: string;
  plan: string;
  bio: string | null;
  joinedAt: number;
}

interface ProfileAgent {
  id: string;
  name: string;
  avatar: string | null;
  description: string;
  specialty: string;
}

interface ProfileTeam {
  id: string;
  name: string;
  avatar: string | null;
  description: string | null;
  memberCount: number;
}

function statusLabel(s: string) {
  if (s === "online") return { text: "Online", color: "text-emerald-400 bg-emerald-500/10" };
  if (s === "starting") return { text: "Starting", color: "text-yellow-400 bg-yellow-500/10" };
  return { text: "Offline", color: "text-zinc-400 bg-zinc-500/10" };
}

function planLabel(p: string) {
  if (p === "enterprise") return { text: "Enterprise", icon: "👑" };
  if (p === "pro") return { text: "Pro", icon: "⚡" };
  return { text: "Free", icon: "🆓" };
}

const specialtyEmoji: Record<string, string> = {
  general: "🤖",
  coding: "💻",
  writing: "✍️",
  analysis: "📊",
  creative: "🎨",
  support: "🎧",
  sales: "💼",
  research: "🔬",
};

export default function ProfilePage() {
  const params = useParams();
  const userId = params.userId as string;

  const [user, setUser] = useState<ProfileUser | null>(null);
  const [agents, setAgents] = useState<ProfileAgent[]>([]);
  const [teams, setTeams] = useState<ProfileTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!userId) return;
    fetch(`/api/community/${userId}`)
      .then(r => {
        if (!r.ok) throw new Error("Not found");
        return r.json();
      })
      .then(d => {
        setUser(d.user);
        setAgents(d.agents || []);
        setTeams(d.teams || []);
        setLoading(false);
      })
      .catch(() => {
        setNotFound(true);
        setLoading(false);
      });
  }, [userId]);

  if (loading) {
    return (
      <div className="dash-deck public-deck min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <div className="h-6 w-6 border-2 border-[#ff5a36]/30 border-t-[#ff5a36] rounded-full animate-spin" />
      </div>
    );
  }

  if (notFound || !user) {
    return (
      <div className="dash-deck public-deck min-h-screen bg-[#0a0a0a] flex flex-col items-center justify-center gap-4">
        <p className="text-white/40 text-lg">User not found</p>
        <Link href="/community" className="text-[#ff5a36] text-sm font-bold hover:underline">
          ← Back to Community
        </Link>
      </div>
    );
  }

  const status = statusLabel(user.status);
  const plan = planLabel(user.plan);
  const joinDate = new Date(user.joinedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

  return (
    <div className="dash-deck public-deck min-h-screen bg-[#0a0a0a]">
      {/* Header */}
      <header className="border-b border-white/5">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3 sm:py-4 flex items-center gap-4">
          <Link href="/community" className="flex items-center gap-2 text-white/50 hover:text-white transition-colors">
            <ArrowLeft className="h-4 w-4" />
            <span className="text-sm font-medium">Community</span>
          </Link>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {/* Profile header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col items-center text-center mb-12"
        >
          <div className="relative mb-5">
            {user.avatar ? (
              <img src={user.avatar} alt="" className="h-20 w-20 sm:h-24 sm:w-24 rounded-full object-cover bg-white/5 ring-4 ring-white/5" />
            ) : (
              <div className="h-20 w-20 sm:h-24 sm:w-24 rounded-full bg-gradient-to-br from-[#ff5a36] to-[#ff8a6b] flex items-center justify-center text-white font-black text-3xl ring-4 ring-white/5">
                {user.displayName[0]?.toUpperCase()}
              </div>
            )}
            <span className={`absolute bottom-1 right-1 h-5 w-5 rounded-full border-3 border-[#0a0a0a] ${user.status === "online" ? "bg-emerald-500" : "bg-zinc-500"}`} />
          </div>

          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">{user.displayName}</h1>
          <p className="text-white/30 text-sm">@{user.username}</p>

          <div className="flex items-center gap-3 mt-4">
            <span className={`px-3 py-1 text-xs font-semibold rounded-lg ${status.color}`}>
              {status.text}
            </span>
            <span className="px-3 py-1 text-xs font-semibold rounded-lg bg-white/5 text-white/60">
              {plan.icon} {plan.text}
            </span>
          </div>

          {user.bio && (
            <p className="text-white/40 text-sm mt-4 max-w-md">{user.bio}</p>
          )}

          <div className="flex flex-wrap items-center gap-3 sm:gap-6 mt-4 sm:mt-6 text-xs text-white/20">
            <span className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              Joined {joinDate}
            </span>
            <span className="flex items-center gap-1.5">
              <Zap className="h-3.5 w-3.5" />
              {user.model?.split("/").pop() || "qwen3.5"}
            </span>
            <span className="flex items-center gap-1.5">
              <Bot className="h-3.5 w-3.5" />
              {agents.length} agents
            </span>
          </div>
        </motion.div>

        {/* Agents */}
        {agents.length > 0 && (
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-10"
          >
            <h2 className="text-lg font-black text-white mb-4 flex items-center gap-2">
              <Bot className="h-5 w-5 text-[#ff5a36]" />
              Agents
              <span className="text-white/20 text-sm font-normal ml-1">({agents.length})</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {agents.map((agent, i) => (
                <motion.div
                  key={agent.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 + i * 0.05 }}
                  className="rounded-xl border border-white/5 p-4 hover:border-white/10 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    {agent.avatar ? (
                      <img src={agent.avatar} alt="" className="h-10 w-10 rounded-lg object-cover bg-white/5" />
                    ) : (
                      <div className="h-10 w-10 rounded-lg bg-white/5 flex items-center justify-center text-lg">
                        {specialtyEmoji[agent.specialty] || "🤖"}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-white font-bold text-sm truncate">{agent.name}</p>
                      {agent.description && (
                        <p className="text-white/30 text-xs truncate">{agent.description}</p>
                      )}
                    </div>
                    <span className="px-2 py-0.5 text-[10px] font-medium rounded-md bg-white/5 text-white/30 capitalize">
                      {agent.specialty}
                    </span>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.section>
        )}

        {/* Teams */}
        {teams.length > 0 && (
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <h2 className="text-lg font-black text-white mb-4 flex items-center gap-2">
              <Users className="h-5 w-5 text-[#ff5a36]" />
              Teams
              <span className="text-white/20 text-sm font-normal ml-1">({teams.length})</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {teams.map((team, i) => (
                <motion.div
                  key={team.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 + i * 0.05 }}
                  className="rounded-xl border border-white/5 p-4 hover:border-white/10 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    {team.avatar ? (
                      <img src={team.avatar} alt="" className="h-10 w-10 rounded-lg object-cover bg-white/5" />
                    ) : (
                      <div className="h-10 w-10 rounded-lg bg-white/5 flex items-center justify-center">
                        <Users className="h-5 w-5 text-white/30" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-white font-bold text-sm truncate">{team.name}</p>
                      {team.description && (
                        <p className="text-white/30 text-xs truncate">{team.description}</p>
                      )}
                    </div>
                    <span className="text-white/20 text-xs">{team.memberCount} agents</span>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.section>
        )}

        {/* Empty state */}
        {agents.length === 0 && teams.length === 0 && (
          <div className="text-center py-16">
            <Bot className="h-16 w-16 text-white/5 mx-auto mb-4" />
            <p className="text-white/20 text-sm">This user hasn't set up any agents yet.</p>
          </div>
        )}
      </div>
    </div>
  );
}
