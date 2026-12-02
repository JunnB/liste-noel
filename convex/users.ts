import { v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import { cleanText, currentUserId, fail, publicUser, requireUser } from "./lib";

export const createUser = internalMutation({
  args: { method: v.object({ name: v.string(), profile: v.any() }) },
  returns: v.id("users"),
  handler: async (ctx) => {
    // Teintes chaudes et froides réparties autour du cercle.
    const hue = Math.floor(Math.random() * 360);
    return await ctx.db.insert("users", { hue });
  },
});

export const me = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return null;
    const user = await ctx.db.get("users", userId);
    if (user === null) return null;
    return { ...publicUser(user)!, hasName: !!user.name };
  },
});

export const setName = mutation({
  args: { name: v.string() },
  handler: async (ctx, { name }) => {
    const userId = await requireUser(ctx);
    const clean = cleanText(name, 40);
    if (!clean) fail("Indique ton prénom.");
    await ctx.db.patch("users", userId, { name: clean });
  },
});
