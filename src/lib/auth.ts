import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  providers: [
    // Existing credentials provider — untouched
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const { compare } = await import("bcryptjs");
        const { getDb, schema } = await import("@/lib/drizzle");
        const { eq } = await import("drizzle-orm");

        const db = getDb();
        const users = db
          .select()
          .from(schema.users)
          .where(eq(schema.users.email, credentials.email as string))
          .all();

        if (users.length === 0) return null;

        const user = users[0];
        const passwordMatch = await compare(
          credentials.password as string,
          user.passwordHash
        );

        if (!passwordMatch) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
        };
      },
    }),

    // Google OAuth provider — always included, env vars read at runtime
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  callbacks: {
    async signIn({ user, account }) {
      // Handle Google OAuth — create or link user in SQLite
      if (account?.provider === "google" && user.email) {
        const { getDb, schema } = await import("@/lib/drizzle");
        const { eq } = await import("drizzle-orm");
        const { v4: uuid } = await import("uuid");

        const db = getDb();
        const existing = db
          .select()
          .from(schema.users)
          .where(eq(schema.users.email, user.email))
          .all();

        if (existing.length === 0) {
          // Create new user from Google
          const now = Date.now();
          const userId = uuid();
          db.insert(schema.users).values({
            id: userId,
            email: user.email,
            name: user.name || user.email.split("@")[0],
            passwordHash: "__oauth__", // No password for OAuth users
            image: user.image || null,
            provider: "google",
            emailVerified: 1, // Google emails are already verified
            subscriptionPlan: "free",
            subscriptionStatus: "inactive",
            credits: 0,
            isAdmin: 0,
            createdAt: now,
            updatedAt: now,
          }).run();
          // Set user.id to our UUID so JWT callback picks it up
          user.id = userId;
        } else {
          // Update existing user with Google info if needed
          const existingUser = existing[0];
          db.update(schema.users)
            .set({
              image: user.image || existingUser.image,
              emailVerified: 1,
              updatedAt: Date.now(),
            })
            .where(eq(schema.users.email, user.email))
            .run();
          // Use existing user's ID
          user.id = existingUser.id;
        }
      }
      return true;
    },

    async jwt({ token, user, account }) {
      if (user) {
        token.id = user.id;
      }

      // For OAuth logins, look up the real user ID from DB
      if (account?.provider === "google" && user?.email) {
        const { getDb, schema } = await import("@/lib/drizzle");
        const { eq } = await import("drizzle-orm");

        const db = getDb();
        const dbUsers = db
          .select()
          .from(schema.users)
          .where(eq(schema.users.email, user.email))
          .all();

        if (dbUsers.length > 0) {
          token.id = dbUsers[0].id;
          token.isAdmin = dbUsers[0].isAdmin === 1;
          token.subscriptionPlan = dbUsers[0].subscriptionPlan;
          token.subscriptionStatus = dbUsers[0].subscriptionStatus;
          token.provider = "google";

          // Check if user has a PG agent already
          try {
            const { Pool } = await import("pg");
            const pool = new Pool({
              connectionString: process.env.DATABASE_URL || "postgresql://team9:team9_password_2026@localhost:5432/team9",
            });
            const pgRes = await pool.query("SELECT id FROM ab_users WHERE id=$1", [dbUsers[0].id]);
            token.hasAgent = pgRes.rows.length > 0;
            await pool.end();
          } catch {
            token.hasAgent = false;
          }
        }
      }

      // For credentials login, load SaaS fields
      if (token.id && !token.isAdmin && !account) {
        const { getDb, schema } = await import("@/lib/drizzle");
        const { eq } = await import("drizzle-orm");
        const db = getDb();
        const dbUsers = db
          .select()
          .from(schema.users)
          .where(eq(schema.users.id, token.id as string))
          .all();
        if (dbUsers.length > 0) {
          token.isAdmin = dbUsers[0].isAdmin === 1;
          token.subscriptionPlan = dbUsers[0].subscriptionPlan;
          token.subscriptionStatus = dbUsers[0].subscriptionStatus;
        }
      }

      return token;
    },

    async session({ session, token }) {
      if (session.user && token.id) {
        session.user.id = token.id as string;
        ((session.user as unknown) as Record<string, unknown>).isAdmin = token.isAdmin || false;
        ((session.user as unknown) as Record<string, unknown>).subscriptionPlan = token.subscriptionPlan || "free";
        ((session.user as unknown) as Record<string, unknown>).subscriptionStatus = token.subscriptionStatus || "inactive";
        ((session.user as unknown) as Record<string, unknown>).hasAgent = token.hasAgent ?? true;
        ((session.user as unknown) as Record<string, unknown>).provider = token.provider || "credentials";
      }
      return session;
    },
  },
});
