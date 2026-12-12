#!/usr/bin/env python3
"""Lambda render (optional, opt-in): render the final video on AWS Lambda with Remotion Lambda instead of
this machine. Scenes are still built and previewed locally; only the render step goes to the cloud, the
finished file is downloaded back to the local machine, and everything the render put in S3 is deleted.

  status              keys, region, function, bucket, account concurrency limit (exit 0 = ready to render)
  setup               create the render function and the S3 bucket (once per region)
  policy user|role    print the IAM policy JSON for the AWS user / the function role (one-time AWS setup)
  cleanup             delete every reelkit site and render left in the bucket (after an interrupted render)

Render with:  python3 skills/video-render/scripts/render.py <slug> --out <folder> --on lambda
Keys come from <repo>/.env (see .env.example): REMOTION_AWS_ACCESS_KEY_ID, REMOTION_AWS_SECRET_ACCESS_KEY,
REMOTION_AWS_REGION (default us-east-1). AWS charges per use (Lambda GB-seconds, S3); small renders usually
fit in the Lambda free tier. The render prints its cost.
"""
import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "core"))
import rk  # noqa: E402

SCRIPT = "lambda.mjs"
SETUP_HELP = """Lambda is not set up yet. One-time setup (AWS console):
  1. IAM -> Policies -> Create policy, JSON: paste the output of
       python3 tools/lambda/lambda_render.py policy role     name it remotion-lambda-policy
  2. IAM -> Roles -> Create role, trusted entity: AWS service / Lambda, attach remotion-lambda-policy,
     role name exactly: remotion-lambda-role
  3. IAM -> Users -> Create user (e.g. remotion-user), attach an inline policy with the output of
       python3 tools/lambda/lambda_render.py policy user
  4. That user -> Security credentials -> Create access key, then put it in .env (copy .env.example):
       REMOTION_AWS_ACCESS_KEY_ID=...   REMOTION_AWS_SECRET_ACCESS_KEY=...   REMOTION_AWS_REGION=us-east-1
  5. python3 tools/lambda/lambda_render.py setup
Docs: https://www.remotion.dev/docs/lambda/setup"""


def env(project_dir=None):
    rk.load_env()
    e = dict(os.environ)
    # plain AWS_* keys work too; Remotion prefers the REMOTION_ names
    for k in ("ACCESS_KEY_ID", "SECRET_ACCESS_KEY", "REGION"):
        if not e.get(f"REMOTION_AWS_{k}") and e.get(f"AWS_{k}"):
            e[f"REMOTION_AWS_{k}"] = e[f"AWS_{k}"]
    e.setdefault("REMOTION_AWS_REGION", "us-east-1")
    if project_dir:
        e["RK_PROJECT"] = str(Path(project_dir).resolve())
    return e


def node(args, project_dir=None, stream=True):
    """Run engine/lambda.mjs; returns (exit code, the RESULT dict or None). Progress lines go to the terminal."""
    rk.require_engine()
    if not (rk.ENGINE / "node_modules" / "@remotion" / "lambda").exists():
        rk.die("@remotion/lambda is missing: run npm install in engine/ (or the setup skill)")
    p = subprocess.Popen(["node", SCRIPT, *args], cwd=rk.ENGINE, env=env(project_dir),
                         stdout=subprocess.PIPE, text=True, bufsize=1)
    res = None
    for line in p.stdout:
        if line.startswith("RESULT "):
            res = json.loads(line[7:])
        elif stream:
            print(line, end="", flush=True)
    return p.wait(), res


def check():
    """The status dict, or None when lambda.mjs failed (bad keys, no network)."""
    _, res = node(["status"], stream=False)
    return res


def ready():
    s = check()
    return bool(s and s.get("ready")), s


def render(info, out_file, codec="h264", crf=None, composition="Reel", concurrency=None, keep=False):
    """Render a synced project (info = rk.sync result) on Lambda into out_file (local path).
    Deletes the site and the render from S3 afterwards (unless keep). Returns the RESULT dict; dies on failure."""
    ok, s = ready()
    if not ok:
        rk.die("Lambda is not ready: run python3 tools/lambda/lambda_render.py status")
    f = info["format"]
    frames = int(info["total"] * f["fps"] + 0.999)
    args = ["render", str(out_file), "--frames", str(frames), "--composition", composition, "--codec", codec]
    if crf is not None:
        args += ["--crf", str(crf)]
    if concurrency:
        args += ["--concurrency", str(concurrency)]
    if keep:
        args.append("--keep")
    rk.say(f"rendering on AWS Lambda ({s['region']}, function {s['function']})")
    code, res = node(args, info["dir"])
    if code or not res:
        rk.die("Lambda render failed (see output above). Its files in S3 were deleted; the local render still works: --on local")
    return res


def cmd_status(_a):
    s = check()
    if s is None:
        rk.die("could not reach AWS with the keys in .env (check them and the network)")
    rk.say(f"keys: {'set' if s.get('keys') else 'missing'} | region: {s.get('region')}")
    if not s.get("keys"):
        print(SETUP_HELP)
        sys.exit(2)
    rk.say(f"function: {s.get('function') or 'none'} | bucket: {s.get('bucket') or 'none'}")
    if s.get("concurrency") is not None:
        c = s["concurrency"]
        rk.say(f"account concurrency limit: {c}" + ("  (low: renders run on fewer functions, so slower; ask AWS Service Quotas "
                                                     "for 'Concurrent executions' 1000 to speed up)" if c < 200 else ""))
    if s.get("leftoverSites"):
        rk.say(f"WARNING: {s['leftoverSites']} reelkit site(s) still in S3: python3 tools/lambda/lambda_render.py cleanup")
    if not s.get("ready"):
        rk.say("not deployed yet: python3 tools/lambda/lambda_render.py setup")
        sys.exit(2)
    rk.say("READY: render with  python3 skills/video-render/scripts/render.py <slug> --out <folder> --on lambda")


def cmd_setup(_a):
    s = check()
    if s is None or not s.get("keys"):
        print(SETUP_HELP)
        sys.exit(2)
    code, res = node(["deploy"])
    if code or not res:
        rk.die("deploy failed (see above). Check the IAM policy and that the role is named remotion-lambda-role")
    rk.say(f"READY: function {res['function']}, bucket {res['bucket']} in {res['region']}")


def cmd_policy(a):
    rk.require_engine()
    # remotion.config.ts needs some project to load; the policy doesn't depend on it
    r = subprocess.run([rk.npx(), "remotion", "lambda", "policies", a.which], cwd=rk.ENGINE, env=env(rk.ENGINE))
    sys.exit(r.returncode)


def cmd_cleanup(_a):
    code, res = node(["cleanup"])
    if code or res is None:
        rk.die("cleanup failed (see above)")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("status").set_defaults(fn=cmd_status)
    sub.add_parser("setup").set_defaults(fn=cmd_setup)
    p = sub.add_parser("policy")
    p.add_argument("which", choices=["user", "role"])
    p.set_defaults(fn=cmd_policy)
    sub.add_parser("cleanup").set_defaults(fn=cmd_cleanup)
    a = ap.parse_args()
    a.fn(a)


if __name__ == "__main__":
    main()
