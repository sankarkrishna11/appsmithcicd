export default {
  async fetchTriggeredJobId() {
    const owner = "sankarkrishna11";
    const repo = "appsmithtest";
    const workflowFile = "deploy-service.yml";
		const token = appsmith.store.ghToken;
		if (!token) {
			await storeValue("jobId", "Please enter and save your GitHub token first.", false);
			return;
		}
    const branch = "main";

    const headers = {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28"
    };

    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    await storeValue("jobId", "Waiting for job ID...");

    // 1. Trigger workflow_dispatch
    const dispatchResp = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/actions/workflows/${workflowFile}/dispatches`,
      {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          ref: branch,
          inputs: {
            service_name: serviceInput.text,
            environment: envSelect.selectedOptionValue,
            dry_run: String(dryrunnamelocal.isSwitchedOn)
          }
        })
      }
    );

    if (!dispatchResp.ok) {
      await storeValue("jobId", `Trigger failed (HTTP ${dispatchResp.status})`);
      return;
    }

    await sleep(3000);

    // 2. Poll latest run and read its job ID
    for (let attempt = 1; attempt <= 15; attempt++) {
      const runsResp = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/actions/workflows/${workflowFile}/runs?event=workflow_dispatch&branch=${branch}&per_page=1`,
        { headers }
      );
      const runsData = await runsResp.json();
      const run = runsData?.workflow_runs?.[0];

      if (run) {
        const jobsResp = await fetch(
          `https://api.github.com/repos/${owner}/${repo}/actions/runs/${run.id}/jobs`,
          { headers }
        );
        const jobsData = await jobsResp.json();
        const job = jobsData?.jobs?.[0];

        if (job?.id) {
          await storeValue("jobId", String(job.id));
          return job.id;
        }
      }

      await sleep(3000);
    }

    await storeValue("jobId", "Job ID not found yet");
  }
};