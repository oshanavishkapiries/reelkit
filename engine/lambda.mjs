// node lambda.mjs <command> [options]          env: RK_PROJECT, REMOTION_AWS_REGION, REMOTION_AWS_ACCESS_KEY_ID,
//                                               REMOTION_AWS_SECRET_ACCESS_KEY (tools/lambda/lambda_render.py sets them)
// Remotion Lambda for reelkit: the scenes are built and previewed locally, only the final render runs on AWS.
//   status                              keys, function, bucket, account concurrency (exit 2 = not ready)
//   deploy                              create the render function and the bucket (once per region)
//   render <out> --frames N [--composition Reel] [--codec h264] [--crf 16] [--concurrency N] [--keep]
//                                       upload this project as a site, render on Lambda, download <out>,
//                                       then delete the render and the site from S3
//   cleanup                             delete every reelkit site and every render left in the bucket
// Lines starting with RESULT carry JSON for the Python wrapper.
import {
  deleteRender,
  deleteSite,
  deployFunction,
  deploySite,
  downloadMedia,
  getAwsClient,
  getFunctions,
  getOrCreateBucket,
  getRenderProgress,
  getSites,
  renderMediaOnLambda,
} from '@remotion/lambda';
import path from 'path';
import {createRequire} from 'module';

const require = createRequire(import.meta.url);

const MEMORY_MB = 2048;
const DISK_MB = 10240;
const TIMEOUT_S = 600;
const LOG_DAYS = 3;
const SITE_PREFIX = 'rk-';

const region = process.env.REMOTION_AWS_REGION || 'us-east-1';
const [cmd, ...argv] = process.argv.slice(2);

function opts(list) {
  const o = {_: []};
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (!a.startsWith('--')) o._.push(a);
    else if (i + 1 < list.length && !list[i + 1].startsWith('--')) o[a.slice(2)] = list[++i];
    else o[a.slice(2)] = true;
  }
  return o;
}

const log = (...a) => console.log('[lambda]', ...a);
const result = (d) => console.log('RESULT ' + JSON.stringify(d));
const mb = (b) => `${(b / 1e6).toFixed(1)} MB`;

async function functionName() {
  const fns = await getFunctions({region, compatibleOnly: true});
  return fns.length ? fns[0].functionName : null;
}

async function bucketName() {
  const {buckets} = await getSites({region});
  return buckets.length ? buckets[0].name : null;
}

async function accountConcurrency() {
  try {
    const {client, sdk} = getAwsClient({region, service: 'lambda'});
    const r = await client.send(new sdk.GetAccountSettingsCommand({}));
    return r.AccountLimit?.ConcurrentExecutions ?? null;
  } catch {
    return null;
  }
}

async function status() {
  const keys = Boolean((process.env.REMOTION_AWS_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID) &&
    (process.env.REMOTION_AWS_SECRET_ACCESS_KEY || process.env.AWS_SECRET_ACCESS_KEY));
  if (!keys) {
    result({ready: false, keys: false, region});
    process.exit(2);
  }
  const [fn, bucket, limit] = await Promise.all([functionName(), bucketName(), accountConcurrency()]);
  const sites = bucket ? (await getSites({region})).sites.filter((s) => s.id.startsWith(SITE_PREFIX)) : [];
  result({ready: Boolean(fn && bucket), keys: true, region, function: fn, bucket, concurrency: limit, leftoverSites: sites.length});
  if (!fn || !bucket) process.exit(2);
}

async function deploy() {
  const fn = await deployFunction({
    region,
    memorySizeInMb: MEMORY_MB,
    diskSizeInMb: DISK_MB,
    timeoutInSeconds: TIMEOUT_S,
    createCloudWatchLogGroup: true,
    cloudWatchLogRetentionPeriodInDays: LOG_DAYS,
  });
  log(`function ${fn.functionName} ${fn.alreadyExisted ? 'already existed' : 'created'}`);
  // folder expiry lets every render carry deleteAfter: a safety net if the local delete ever fails
  const b = await getOrCreateBucket({region, enableFolderExpiry: true});
  log(`bucket ${b.bucketName} ${b.alreadyExisted ? 'already existed' : 'created'}`);
  result({function: fn.functionName, bucket: b.bucketName, region});
}

async function deleteAll(bucket, siteName, renderId) {
  let freed = 0;
  if (renderId) {
    try {
      freed += (await deleteRender({region, bucketName: bucket, renderId})).freedBytes;
      log(`deleted render ${renderId} from S3`);
    } catch (e) {
      log(`WARNING: could not delete render ${renderId}: ${e.message} (it expires after 1 day; or run cleanup)`);
    }
  }
  if (siteName) {
    try {
      freed += (await deleteSite({region, bucketName: bucket, siteName})).totalSizeInBytes;
      log(`deleted site ${siteName} from S3`);
    } catch (e) {
      log(`WARNING: could not delete site ${siteName}: ${e.message} (run cleanup)`);
    }
  }
  return freed;
}

async function render(o) {
  const out = path.resolve(o._[0] || '');
  if (!o._[0]) throw new Error('render needs an output file');
  const frames = Number(o.frames || 0);
  const fn = await functionName();
  if (!fn) throw new Error('no Remotion Lambda function in ' + region + ': run deploy first');
  const {bucketName: bucket} = await getOrCreateBucket({region, enableFolderExpiry: true});

  // keep the parallel functions under the account limit (new AWS accounts often allow only 10)
  let framesPerLambda;
  const want = o.concurrency ? Number(o.concurrency) : null;
  const limit = await accountConcurrency();
  const cap = want || (limit && limit < 200 ? Math.max(1, limit - 2) : null);
  if (cap && frames) framesPerLambda = Math.max(20, Math.ceil(frames / cap));

  const {webpackOverride, publicDir} = require('./webpack-override.cjs');
  const siteName = `${SITE_PREFIX}${path.basename(process.env.RK_PROJECT || 'video').toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 40)}-${Date.now()}`;
  let renderId = null;
  let lastPct = -1;
  try {
    log(`bundling and uploading site ${siteName} to ${bucket}`);
    const {serveUrl, stats} = await deploySite({
      entryPoint: path.resolve('src/index.ts'),
      bucketName: bucket,
      region,
      siteName,
      privacy: 'public',
      options: {webpackOverride, publicDir: publicDir()},
    });
    log(`site uploaded (${stats.uploadedFiles} files)`);

    const r = await renderMediaOnLambda({
      region,
      functionName: fn,
      serveUrl,
      composition: o.composition || 'Reel',
      codec: o.codec || 'h264',
      ...(o.crf ? {crf: Number(o.crf)} : {}),
      imageFormat: 'jpeg',
      privacy: 'private',
      deleteAfter: '1-day',
      maxRetries: 2,
      ...(framesPerLambda ? {framesPerLambda} : {}),
    });
    renderId = r.renderId;
    log(`render ${renderId} started${framesPerLambda ? ` (${framesPerLambda} frames per function)` : ''}`);

    const t0 = Date.now();
    let p;
    for (;;) {
      await new Promise((res) => setTimeout(res, 2000));
      p = await getRenderProgress({region, bucketName: bucket, functionName: fn, renderId});
      if (p.fatalErrorEncountered) {
        const e = p.errors[0];
        throw new Error(`render failed on Lambda: ${e ? e.message : 'unknown error'}${e && e.stack ? '\n' + e.stack.split('\n').slice(0, 4).join('\n') : ''}`);
      }
      const pct = Math.floor(p.overallProgress * 100);
      if (pct !== lastPct) {
        lastPct = pct;
        log(`Rendered ${p.framesRendered}/${frames || '?'} frames, ${pct}% (${p.lambdasInvoked} functions, ${p.costs.displayCost} so far)`);
      }
      if (p.done) break;
    }
    const took = (Date.now() - t0) / 1000;
    log(`rendered in ${took.toFixed(1)}s on Lambda, downloading`);
    const dl = await downloadMedia({region, bucketName: bucket, renderId, outPath: out});
    log(`downloaded ${dl.outputPath} (${mb(dl.sizeInBytes)})`);
    const freed = o.keep ? 0 : await deleteAll(bucket, siteName, renderId);
    result({file: dl.outputPath, bytes: dl.sizeInBytes, seconds: took, cost: p.costs.accruedSoFar, displayCost: p.costs.displayCost,
      currency: p.costs.currency, functions: p.lambdasInvoked, freedBytes: freed, kept: Boolean(o.keep), region});
  } catch (e) {
    if (!o.keep) await deleteAll(bucket, siteName, renderId);
    throw e;
  }
}

async function cleanup() {
  const {sites, buckets} = await getSites({region});
  if (!buckets.length) {
    log('no Remotion bucket in ' + region + ': nothing to delete');
    result({sites: 0, renders: 0, freedBytes: 0});
    return;
  }
  const bucket = buckets[0].name;
  let freed = 0;
  let n = 0;
  for (const s of sites.filter((x) => x.id.startsWith(SITE_PREFIX))) {
    freed += (await deleteSite({region, bucketName: bucket, siteName: s.id})).totalSizeInBytes;
    n++;
    log(`deleted site ${s.id}`);
  }
  // renders live under renders/<id>/ in the same bucket
  const {client, sdk} = getAwsClient({region, service: 's3'});
  let renders = 0;
  let token;
  do {
    const l = await client.send(new sdk.ListObjectsV2Command({Bucket: bucket, Prefix: 'renders/', ContinuationToken: token}));
    const objs = l.Contents || [];
    if (objs.length) {
      await client.send(new sdk.DeleteObjectsCommand({Bucket: bucket, Delete: {Objects: objs.map((x) => ({Key: x.Key}))}}));
      renders += objs.length;
      freed += objs.reduce((t, x) => t + (x.Size || 0), 0);
    }
    token = l.IsTruncated ? l.NextContinuationToken : undefined;
  } while (token);
  log(`deleted ${n} site(s) and ${renders} render file(s), freed ${mb(freed)}`);
  result({sites: n, renders, freedBytes: freed, bucket});
}

try {
  const o = opts(argv);
  if (cmd === 'status') await status();
  else if (cmd === 'deploy') await deploy();
  else if (cmd === 'render') await render(o);
  else if (cmd === 'cleanup') await cleanup();
  else {
    console.error('usage: node lambda.mjs status|deploy|render <out> --frames N|cleanup');
    process.exit(64);
  }
} catch (e) {
  console.error('[lambda] ERROR: ' + (e && e.message ? e.message : e));
  process.exit(1);
}
