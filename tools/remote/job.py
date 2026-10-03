# Runs on Colab. Starts RK_CMD_B64 (base64 bash script) detached (survives the exec websocket dropping),
# logging to /content/rk/logs/<RK_JOB>.log, which ends with "RK_EXIT=<code>".
# Refuses to start if a job with the same name is still running.
import base64, os, subprocess

job = os.environ["RK_JOB"]
cmd = base64.b64decode(os.environ["RK_CMD_B64"]).decode()
os.makedirs("/content/rk/logs", exist_ok=True)
log, pidf = f"/content/rk/logs/{job}.log", f"/content/rk/logs/{job}.pid"
if os.path.exists(pidf):
    pid = int(open(pidf).read())
    try:  # a finished job stays a zombie (the kernel never reaps it), so check the state too
        alive = open(f"/proc/{pid}/stat").read().split(")")[-1].split()[0] != "Z"
    except FileNotFoundError:
        alive = False
    if alive and os.environ.get("RK_FORCE") != "1":
        print(f"RK_BUSY {job} pid={pid}")
        raise SystemExit
script = f"/content/rk/logs/{job}.sh"
open(script, "w").write(f"set -o pipefail\n{cmd}\n")
p = subprocess.Popen(f"bash {script} > {log} 2>&1; echo RK_EXIT=$? >> {log}", shell=True,
                     start_new_session=True, executable="/bin/bash")
open(pidf, "w").write(str(p.pid))
print(f"RK_STARTED {job} pid={p.pid}")
