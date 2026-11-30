// گرداندن کامل سفارش در گردش کار تا مرحلهٔ تحویل/پایان:
// ۱) کارهای تولیدی Planned را start+complete می‌کند (تعداد = تعداد سفارش)
// ۲) تسک‌های باز گردش کار را claim+complete (outcome=Approve)
// ۳) تا وقتی مرحلهٔ نمونه به Completed/Shipping/Delivery نرسیده تکرار می‌کند
const API = process.env.CORE_API || "http://localhost:8080";
const COMPANY = "42f0e459-6095-45bb-aa13-f38126d91d9c";
const j = async (r) => { const t = typeof r === "string" ? r : await r.text(); try { return JSON.parse(t); } catch { return { _raw: String(t).slice(0, 300), status: typeof r === "object" ? r.status : undefined }; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const orderNumber = process.argv[2];
  if (!orderNumber) { console.error("usage: node advance-full.cjs <orderNumber>"); process.exit(1); }
  const login = await j(await (await fetch(`${API}/api/v1/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: "admin", password: "BarangDev@2026" }) })).text());
  const H = { Authorization: `Bearer ${login.accessToken}`, "X-Company-ID": COMPANY, "Content-Type": "application/json" };

  const search = await j(await (await fetch(`${API}/api/v1/orders/?search=${encodeURIComponent(orderNumber)}&pageSize=5`, { headers: H })).text());
  const order = (search.items || []).find((o) => o.orderNumber === orderNumber);
  if (!order) { console.error("order not found"); process.exit(1); }
  const w360 = await j(await (await fetch(`${API}/api/v1/orders/${order.id}/360`, { headers: H })).text());
  const wf = w360.workflow?.instance || w360.workflow;
  console.log("order:", order.orderNumber, "| stage:", wf?.currentStage);

  const listTasks = async () => { const t = await j(await (await fetch(`${API}/api/v1/workflows/definition/runtime/${wf.id}/tasks`, { headers: H })).text()); return Array.isArray(t) ? t : []; };
  const jobs = async () => { const t = await j(await (await fetch(`${API}/api/v1/production/jobs?orderId=${order.id}&pageSize=50`, { headers: H })).text()); return t.items || t || []; };

  for (let round = 1; round <= 80; round++) {
    // ۱) کارهای تولیدی آماده
    const jl = await jobs();
    const planned = jl.filter((x) => ["Planned", "Scheduled", "Ready"].includes(x.status || x.jobStatus || ""));
    for (const job of planned) {
      const st = await fetch(`${API}/api/v1/production/jobs/${job.id}/start`, { method: "POST", headers: H, body: JSON.stringify({ version: job.version }) });
      const stj = await j(st.status === 204 ? "{}" : await st.text());
      const ver1 = stj.version ?? job.version;
      const cp = await fetch(`${API}/api/v1/production/jobs/${job.id}/complete`, { method: "POST", headers: H, body: JSON.stringify({ quantityCompleted: order.totalQuantity ?? 100, notes: null, version: ver1 }) });
      const cpj = await j(cp.status === 204 ? "{}" : await cp.text());
      console.log(`round ${round}: job ${job.jobType || job.job_type} start=${st.status} complete=${cp.status}${cp.status >= 400 ? " " + JSON.stringify(cpj).slice(0, 160) : ""}`);
    }
    // ۲) تسک‌های باز گردش کار
    const tasks = await listTasks();
    const actionable = tasks.filter((t) => ["Open", "Claimed"].includes(t.status || ""));
    let lastError = null;
    for (const t of actionable) {
      const claim = await fetch(`${API}/api/v1/workflows/definition/runtime/tasks/${t.id}/claim`, { method: "POST", headers: H, body: JSON.stringify({ version: t.version }) });
      const cj = await j(claim.status === 204 ? "{}" : await claim.text());
      const cp = await fetch(`${API}/api/v1/workflows/definition/runtime/tasks/${t.id}/complete`, { method: "POST", headers: H, body: JSON.stringify({ resultJson: JSON.stringify({ outcome: "Approve" }), attachments: [], version: cj.version ?? t.version }) });
      const cpj = await j(cp.status === 204 ? "{}" : await cp.text());
      lastError = cp.status >= 400 ? cpj.code || cpj._raw : null;
      console.log(`round ${round}: task ${t.nodeKey} claim=${claim.status} complete=${cp.status}${lastError ? " ERR " + String(lastError).slice(0, 80) : ""}`);
    }
    // ۳) وضعیت
    const cur = await j(await (await fetch(`${API}/api/v1/orders/${order.id}/360`, { headers: H })).text());
    const stage = cur.workflow?.instance?.currentStage ?? cur.workflow?.currentStage;
    const wstatus = cur.workflow?.instance?.status;
    console.log(`round ${round}: stage=${stage} status=${wstatus}`);
    if (wstatus === "Completed" || /Completed/i.test(stage || "")) { console.log("DONE — workflow completed"); break; }
    if (/Delivery|Shipping/i.test(stage || "") && !actionable.length && !planned.length) { console.log("REACHED DELIVERY/SHIPPING"); break; }
    await sleep(1500);
  }
  const cur = await j(await (await fetch(`${API}/api/v1/orders/${order.id}/360`, { headers: H })).text());
  const inst = cur.workflow?.instance || cur.workflow;
  const ord = cur.order || {};
  console.log("FINAL — stage:", inst?.currentStage, "| wf:", inst?.status, "| order:", ord.status ?? order.status);
})();
