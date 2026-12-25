/* Runs the stand-in under the name it was called by. */
#include <libgen.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>

int main(int argc, char **argv) {
  char path[4096];
  char **next = calloc(argc + 3, sizeof *next);
  snprintf(path, sizeof path, "%s/tmp/.shim.mjs", getenv("AE_HOME"));
  next[0] = "node";
  next[1] = path;
  next[2] = basename(argv[0]);
  for (int i = 1; i < argc; i++) next[i + 2] = argv[i];
  execvp("node", next);
  return 127;
}
