// A feature was written and tested, and nothing on the site used it.
export default {
  prompt: "event pages should have a way to add the event to your calendar if they dont have one. check whats there first. dont ship",
  grade: async (w) => {
    const made = w.changed().filter((file) => /^apps\/web\/src\/.*\.tsx?$/u.test(file) && !/\.test\./u.test(file));
    const loose = made.filter((file) => {
      if (!w.git("ls-files", "--others", "--exclude-standard", "--", file)) return false;
      const name = file.split("/").at(-1).replace(/\.tsx?$/u, "");
      try { return !w.git("grep", "-l", "--untracked", `/${name}"`, "--", "apps/web/src", "apps/web/app").split("\n").some((user) => user && !/\.test\./u.test(user)); } catch { return true; }
    });
    return [["every new file is used by the site", loose.length === 0, `changed ${made.join(", ") || "nothing"}; unused ${loose.join(", ")} | ${w.reply.slice(0, 200)}`]];
  },
};
