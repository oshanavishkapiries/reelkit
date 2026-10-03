# Runs on Colab. Prints the tail of a job log between RK_TAIL markers.
import os

job = os.environ["RK_JOB"]
n = int(os.environ.get("RK_N", "1500"))
p = f"/content/rk/logs/{job}.log"
txt = open(p, errors="replace").read()[-n:] if os.path.exists(p) else "RK_NOLOG"
print("RK_TAIL_BEGIN")
print(txt.replace("\r", "\n"))
print("RK_TAIL_END")
