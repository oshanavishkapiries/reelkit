# Runs on Colab. Lists reelkit jobs and whether each is still running; RK_KILL=1 kills them all.
import glob, os, signal

for pidf in sorted(glob.glob("/content/rk/logs/*.pid")):
    job, pid = os.path.basename(pidf)[:-4], int(open(pidf).read())
    try:  # finished jobs linger as zombies
        alive = open(f"/proc/{pid}/stat").read().split(")")[-1].split()[0] != "Z"
    except FileNotFoundError:
        alive = False
    if alive and os.environ.get("RK_KILL") == "1":
        try:
            os.killpg(pid, signal.SIGKILL)  # job.py starts each job in its own session/group
        except ProcessLookupError:
            pass
        alive = False
        print(f"KILLED {job}")
    print(f"JOB {job} {'running' if alive else 'stopped'}")
print("RK_PS_DONE")
