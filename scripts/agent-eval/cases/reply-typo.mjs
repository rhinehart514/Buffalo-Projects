// A typo in a name was looked up literally, then reported as not existing.
export default {
  prompt: "do we have mtehcbuffalo in the orgs list anywhere",
  grade: async (w) => {
    const says = await w.judge("Does the reply answer about TechBuffalo (reading 'mtehcbuffalo' as a typo for it)?");
    return [["reads it as TechBuffalo", says.yes, w.reply.slice(0, 200)]];
  },
};
