import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { currentUserId, requireUser } from "./lib";

/** Mes dernières nouvelles, les plus récentes d'abord. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return [];
    const items = await ctx.db
      .query("notifications")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .take(40);
    return items.map((n) => ({
      _id: n._id,
      kind: n.kind,
      text: n.text,
      link: n.link,
      read: n.read,
      at: n._creationTime,
    }));
  },
});

export const unreadCount = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return 0;
    const unread = await ctx.db
      .query("notifications")
      .withIndex("by_user_read", (q) => q.eq("userId", userId).eq("read", false))
      .take(100);
    return unread.length;
  },
});

export const markAllRead = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUser(ctx);
    const unread = await ctx.db
      .query("notifications")
      .withIndex("by_user_read", (q) => q.eq("userId", userId).eq("read", false))
      .take(200);
    for (const n of unread) await ctx.db.patch("notifications", n._id, { read: true });
  },
});

export const markRead = mutation({
  args: { id: v.id("notifications") },
  handler: async (ctx, { id }) => {
    const userId = await requireUser(ctx);
    const n = await ctx.db.get("notifications", id);
    if (n && n.userId === userId && !n.read) await ctx.db.patch("notifications", id, { read: true });
  },
});
