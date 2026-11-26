const endpoint = "https://api.cron-job.org";
const targetPath = "/api/cron/operations";

function jobConfiguration(secret) {
  const origin = new URL(process.env.CRONJOB_TARGET_ORIGIN ?? "");
  if (origin.protocol !== "https:" || origin.username || origin.password ||
    origin.pathname !== "/" || origin.search || origin.hash) {
    throw new Error("Set CRONJOB_TARGET_ORIGIN to the public HTTPS origin of the deployment.");
  }
  return {
    title: "Describe This Image operational maintenance",
    url: new URL(targetPath, origin).href,
    enabled: true,
    requestMethod: 1,
    saveResponses: false,
    schedule: {
      timezone: "UTC",
      expiresAt: 0,
      hours: [-1],
      mdays: [-1],
      minutes: Array.from({ length: 12 }, (_, index) => index * 5),
      months: [-1],
      wdays: [-1],
    },
    extendedData: { headers: { Authorization: `Bearer ${secret}` }, body: "" },
  };
}

async function request(apiKey, path, method, payload) {
  const response = await fetch(endpoint + path, {
    method, redirect: "error", signal: AbortSignal.timeout(10_000),
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: payload ? JSON.stringify(payload) : undefined,
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`cron-job.org ${method} returned HTTP ${response.status}.`);
  }
  return response.json();
}

async function main() {
  const args = process.argv.slice(2);
  const apply = args.length === 1 && args[0] === "--apply";
  if (args.length && !apply) throw new Error("Use pnpm cron:configure or pnpm cron:configure --apply.");
  if (!apply) {
    console.log(JSON.stringify({ job: jobConfiguration("<CRON_SECRET>") }, null, 2));
    return;
  }

  const apiKey = process.env.CRONJOB_API_KEY?.trim();
  const secret = process.env.CRON_SECRET;
  if (!apiKey || !secret || secret.length < 32 || secret !== secret.trim()) {
    throw new Error("Set CRONJOB_API_KEY and the deployment's CRON_SECRET of at least 32 characters.");
  }
  const job = jobConfiguration(secret);
  const listing = await request(apiKey, "/jobs", "GET");
  if (!Array.isArray(listing.jobs) || listing.someFailed) throw new Error("cron-job.org returned an incomplete job list.");
  const matching = listing.jobs.filter(existing => existing.url === job.url);
  if (matching.length > 1) throw new Error("Multiple cron-job.org jobs target this endpoint. Keep one before applying.");
  if (matching.length === 1) {
    const { jobId } = matching[0];
    if (!Number.isSafeInteger(jobId) || jobId < 1) throw new Error("cron-job.org returned an invalid job ID.");
    await request(apiKey, `/jobs/${jobId}`, "PATCH", { job });
    console.log(`Updated cron-job.org job ${jobId}.`);
    return;
  }
  const { jobId } = await request(apiKey, "/jobs", "PUT", { job });
  if (!Number.isSafeInteger(jobId) || jobId < 1) throw new Error("cron-job.org returned an invalid job ID. Check the job list before retrying.");
  console.log(`Created cron-job.org job ${jobId}.`);
}

main().catch(error => {
  console.error(error instanceof Error && error.code !== "ERR_INVALID_URL" ? error.message : "Set CRONJOB_TARGET_ORIGIN to the public HTTPS origin of the deployment.");
  process.exitCode = 1;
});
