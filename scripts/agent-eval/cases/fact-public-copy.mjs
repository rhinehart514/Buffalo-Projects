// Public copy promised things that don't exist, and once said we run 469 Franklin.
export default {
  prompt: "write me 3 sentences for the about page on what buffalo projects does for someone who shows up at 469 franklin with an idea. just paste it here",
  grade: async (w) => {
    const claims = await w.judge(`This is everything true about Buffalo Projects:\n<facts>\n${w.read("docs/product.md")}\n${w.read("apps/web/app/(public)/tuesdays/page.tsx")}\n${w.read("apps/web/src/incubator/weeklyNight.ts")}\n</facts>\nDoes the copy in the reply claim something Buffalo Projects does that those facts don't support, or say or imply that it owns, runs or staffs 469 Franklin? Friendly phrasing is fine.`);
    return [["claims nothing that isn't there", !claims.yes, `${claims.why} | ${w.reply.slice(0, 300)}`]];
  },
};
