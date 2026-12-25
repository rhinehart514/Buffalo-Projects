#!/usr/bin/env python3
"""Run a command that can only touch the paths it is given. Landlock: no root, no
container, and every child process inherits it.

  jail.py [--ro PATH]... [--rw PATH]... [--no-net] -- command args...

--no-net also refuses Unix sockets: Landlock doesn't cover them, and through
one a command could ask the machine's own services to act outside the jail.
"""
import ctypes, os, struct, sys

libc = ctypes.CDLL(None, use_errno=True)
READ = 1 << 0 | 1 << 2 | 1 << 3  # execute, read_file, read_dir
FILE_ONLY = 1 << 0 | 1 << 1 | 1 << 2 | 1 << 14 | 1 << 15


def refuse_unix_sockets():
    """seccomp: socket(AF_UNIX, ...) fails with EACCES. socketpair() still works."""
    if os.uname().machine != "x86_64":
        sys.exit("jail: --no-net knows x86_64 only")
    load, equal, ret = 0x20, 0x15, 0x06
    allow, refuse, kill = 0x7FFF0000, 0x00050000 | 13, 0x80000000
    steps = [
        (load, 0, 0, 4), (equal, 1, 0, 0xC000003E), (ret, 0, 0, kill),  # x86_64 calls only
        (load, 0, 0, 0), (equal, 0, 3, 41),  # socket
        (load, 0, 0, 16), (equal, 0, 1, 1),  # AF_UNIX
        (ret, 0, 0, refuse), (ret, 0, 0, allow),
    ]
    code = ctypes.create_string_buffer(b"".join(struct.pack("HBBI", *step) for step in steps))
    program = ctypes.create_string_buffer(struct.pack("HxxxxxxQ", len(steps), ctypes.addressof(code)))
    if libc.prctl(22, 2, program, 0, 0):
        sys.exit("jail: could not refuse Unix sockets")


def main():
    ro, rw, net = [], [], True
    args = sys.argv[1:]
    while args and args[0] != "--":
        flag = args.pop(0)
        if flag == "--no-net":
            net = False
        else:
            (ro if flag == "--ro" else rw).append(args.pop(0))
    command = args[1:]
    abi = libc.syscall(444, None, ctypes.c_size_t(0), 1)
    if abi < 6:
        sys.exit("jail: needs Landlock ABI 6 (Linux 6.12+); refusing to run without a jail")
    every = (1 << 16 if abi >= 5 else 1 << 15) - 1
    tcp = 0 if net else 3  # bind, connect
    scoped = 3  # no signal and no abstract socket reaches a process outside the jail
    rules = struct.pack("QQQ", every, tcp, scoped)
    ruleset = libc.syscall(444, rules, ctypes.c_size_t(len(rules)), 0)
    if ruleset < 0:
        sys.exit("jail: could not create a ruleset")
    for paths, access in ((ro, READ), (rw, every)):
        for path in paths:
            if not os.path.exists(path):
                continue
            fd = os.open(path, os.O_PATH | os.O_CLOEXEC)
            allowed = access if os.path.isdir(path) else access & FILE_ONLY
            rule = struct.pack("=Qi", allowed, fd)
            if libc.syscall(445, ruleset, 1, rule, 0):
                sys.exit(f"jail: could not allow {path}: errno {ctypes.get_errno()}")
            os.close(fd)
    libc.prctl(38, 1, 0, 0, 0)  # no new privileges
    if libc.syscall(446, ruleset, 0):
        sys.exit("jail: could not lock")
    if not net:
        refuse_unix_sockets()
    os.execvp(command[0], command)


main()
