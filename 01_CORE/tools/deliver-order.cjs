// تحویل کامل سفارش: رزرو و خروج انبار → کارهای تولیدی (اپراتور/تجهیزات + start/complete) → تسک‌های گردش کار → تا پایان
const API = process.env.CORE_API || "http://localhost:8080";
const COMPANY = "42f0e459-6095-45bb-aa13-f38126d91d9c";
const WAREHOUSE = "1623ffb7-7374-4598-9b79-fff2832b9fec";
const OPERATOR = "2226b36f-32bb-405e-aa8a-0be102f9d434";
const EQ = { printer: "8d376f67-edce-474d-8dd2-95a6a402ca16", dtg: "4b8d94e6-e105-434c-80b6-ea59f2b1225a", press: "2bb1a834-058b-4809-bc5e-24e42c1c5f8e", iron: "92500fca-d929-4e5f-902c-528a28f32b5b" };
const j = async (r) => { const t = typeof r === "string" ? r : await r.text(); try { return JSON.parse(t); } catch { return { _raw: String(t).slice(0, 260) }; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const equipmentFor = (jobType) => jobType === "Print" ? EQ.dtg : jobType === "HeatPress" ? EQ.press : jobType === "Ironing" ? EQ.iron : null;

(async () => {
  const orderNumber = process.argv[2];
  if (!orderNumber) { console.error("usage: node deliver-order.cjs <orderNumber>"); process.exit(1); }
  const login = await j(await (await fetch(`${API}/api/v1/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: "admin", password: "BarangDev@2026" }) })).text());
  const H = { Authorization: `Bearer ${login.accessToken}`, "X-Company-ID": COMPANY, "Content-Type": "application/json" };
  const P = (u, b) => fetch(API + u, { method: "POST", headers: H, body: JSON.stringify(b ?? {}) });

  const search = await j(await (await fetch(`${API}/api/v1/orders/?search=${encodeURIComponent(orderNumber)}&pageSize=5`, { headers: H })).text());
  const order = (search.items || []).find((o) => o.orderNumber === orderNumber);
  if (!order) { console.error("order not found"); process.exit(1); }
  const w360 = await j(await (await fetch(`${API}/api/v1/orders/${order.id}/360`, { headers: H })).text());
  const wf = w360.workflow?.instance || w360.workflow;
  const item = (w360.items || w360.order?.items || [])[0];
  console.log("order:", order.orderNumber, "| item qty:", item?.quantity, "| stage:", wf?.currentStage);
  const QTY = item?.quantity ?? 100;

  // ۱) رزرو + خروج انبار سفارش (تراکنش WAREHOUSE_ISSUE با شناسه رزرو — پیش‌نیاز start کارهای تولیدی)
  const orderItemId = item?.id;
  if (orderItemId) {
    const res = await P("/api/v1/inventory/reservations", { orderItemId, warehouseId: WAREHOUSE, quantity: QTY, idempotencyKey: `deliver-${order.id}-${Date.now()}` });
    const resj = await j(res.status === 204 ? "{}" : await res.text());
    console.log("reserve:", res.status, res.status >= 400 ? JSON.stringify(resj).slice(0, 160) : "ok");
    const iss = await P(`/api/v1/inventory/orders/${order.id}/issues`, { warehouseId: WAREHOUSE, reference: `DELIVER-${orderNumber}-${Date.now()}`, items: [{ orderItemId, quantity: QTY }] });
    const issj = await j(iss.status === 204 ? "{}" : await iss.text());
    console.log("warehouse issue:", iss.status, iss.status >= 400 ? JSON.stringify(issj).slice(0, 200) : "ok");
  }

  // ۲) حلقهٔ پیشبرد: کارهای تولیدی + تسک‌های گردش کار
  for (let round = 1; round <= 60; round++) {
    // کارهای تولیدیِ همین سفارش — از پنجرهٔ ۳۶۰
    const cur2 = await j(await (await fetch(`${API}/api/v1/orders/${order.id}/360`, { headers: H })).text());
    const jobs = Array.isArray(cur2.production) ? cur2.production : (cur2.production?.jobs || []);
    const planned = jobs.filter((x) => ["Planned", "Scheduled", "Ready"].includes(x.status || x.jobStatus || ""));
    for (const job of planned) {
      const type = job.jobType || job.job_type;
      const pl = await fetch(`${API}/api/v1/production/jobs/${job.id}/plan`, { method: "PUT", headers: H, body: JSON.stringify({ priority: "Normal", plannedStartUtc: null, plannedEndUtc: null, queuePosition: 0, version: job.version }) });
      const plj = await j(pl.status === 204 ? "{}" : await pl.text());
      let ver = plj.version ?? job.version;
      const a1 = await fetch(`${API}/api/v1/production/jobs/${job.id}/operator`, { method: "PUT", headers: H, body: JSON.stringify({ operatorUserId: OPERATOR, version: ver }) });
      const a1j = await j(a1.status === 204 ? "{}" : await a1.text());
      ver = a1j.version ?? ver;
      const eqId = equipmentFor(type);
      if (eqId) {
        const a2 = await fetch(`${API}/api/v1/production/jobs/${job.id}/equipment`, { method: "PUT", headers: H, body: JSON.stringify({ equipmentId: eqId, version: ver }) });
        const a2j = await j(a2.status === 204 ? "{}" : await a2.text());
        ver = a2j.version ?? ver;
      }
      const st = await P(`/api/v1/production/jobs/${job.id}/start`, { version: ver });
      const stj = await j(st.status === 204 ? "{}" : await st.text());
      const ver2 = stj.version ?? ver;
      const cp = await P(`/api/v1/production/jobs/${job.id}/complete`, { quantityCompleted: QTY, notes: null, version: ver2 });
      const cpj = await j(cp.status === 204 ? "{}" : await cp.text());
      console.log(`round ${round}: job ${type} plan=${pl.status} assign=${a1.status} start=${st.status} complete=${cp.status}${cp.status >= 400 ? " " + JSON.stringify(cpj).slice(0, 160) : ""}`);
    }
    // تسک‌های گردش کار
    const tasks = await j(await (await fetch(`${API}/api/v1/workflows/definition/runtime/${wf.id}/tasks`, { headers: H })).text());
    const actionable = (Array.isArray(tasks) ? tasks : []).filter((t) => ["Open", "Claimed"].includes(t.status || ""));
    for (const t of actionable) {
      const claim = await P(`/api/v1/workflows/definition/runtime/tasks/${t.id}/claim`, { version: t.version });
      const cj = await j(claim.status === 204 ? "{}" : await claim.text());
      const cp = await P(`/api/v1/workflows/definition/runtime/tasks/${t.id}/complete`, { resultJson: JSON.stringify({ outcome: "Approve" }), attachments: [], version: cj.version ?? t.version });
      const cpj = await j(cp.status === 204 ? "{}" : await cp.text());
      console.log(`round ${round}: task ${t.nodeKey} claim=${claim.status} complete=${cp.status}${cp.status >= 400 ? " ERR " + JSON.stringify(cpj).slice(0, 120) : ""}`);
    }
    const cur = await j(await (await fetch(`${API}/api/v1/orders/${order.id}/360`, { headers: H })).text());
    const stage = cur.workflow?.instance?.currentStage;
    const wstatus = cur.workflow?.instance?.status;
    console.log(`round ${round}: stage=${stage} wf=${wstatus}`);
    if (wstatus === "Completed" || /Completed|Delivery|Shipping/i.test(stage || "")) { console.log("REACHED END:", stage, "/", wstatus); break; }
    await sleep(1500);
  }
  const cur = await j(await (await fetch(`${API}/api/v1/orders/${order.id}/360`, { headers: H })).text());
  const inst = cur.workflow?.instance || cur.workflow;
  console.log("FINAL — stage:", inst?.currentStage, "| wf:", inst?.status, "| order status:", (cur.order || order).status);
})();
