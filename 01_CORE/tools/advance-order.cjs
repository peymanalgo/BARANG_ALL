// گرداندن یک سفارش در گردش کار BARANG.ORDER تا پایان — کامل کردن ترتیبی تسک‌های باز
//用法: node advance-order.cjs <orderNumber> [outcome]
// هر تسک باز (Open) با outcome=Approve کامل می‌شود؛ تسک‌های بعدی خودکار ساخته می‌شوند.
const API = process.env.CORE_API || "http://localhost:8080";
const COMPANY = "42f0e459-6095-45bb-aa13-f38126d91d9c";
const USER = process.env.ADMIN_USER || "admin";
const PASS = process.env.ADMIN_PASS || "BarangDev@2026";

const j = async (r) => { const t = typeof r === "string" ? r : await r.text(); try { return JSON.parse(t); } catch { return { _raw: String(t).slice(0, 300), status: typeof r === "object" ? r.status : undefined }; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const orderNumber = process.argv[2];
  const outcome = process.argv[3] || "Approve";
  if (!orderNumber) { console.error("usage: node advance-order.cjs <orderNumber>"); process.exit(1); }

  const login = await j(await (await fetch(`${API}/api/v1/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: USER, password: PASS }) })).text());
  const token = login.accessToken;
  if (!token) { console.error("login failed:", JSON.stringify(login).slice(0, 200)); process.exit(1); }
  const H = { "Authorization": `Bearer ${token}`, "X-Company-ID": COMPANY, "Content-Type": "application/json" };

  const get = async (u) => j(await (await fetch(API + u, { headers: H })).text());
  const post = async (u, b) => j(await (await fetch(API + u, { method: "POST", headers: H, body: JSON.stringify(b ?? {}) })).text());

  // پیدا کردن سفارش بر اساس شماره
  const search = await j(await (await fetch(`${API}/api/v1/orders/?search=${encodeURIComponent(orderNumber)}&pageSize=5`, { headers: H })).text());
  const order = (search.items || []).find((o) => o.orderNumber === orderNumber) || (search.items || [])[0];
  if (!order) { console.error("order not found:", JSON.stringify(search).slice(0, 200)); process.exit(1); }
  console.log("order:", order.orderNumber, "| status:", order.status, "| id:", order.id);

  // نمونه گردش کار سفارش
  const w360 = await j(await (await fetch(`${API}/api/v1/orders/${order.id}/360`, { headers: H })).text());
  const wf = w360.workflow?.instance || w360.workflow;
  const instanceId = wf?.id;
  if (!instanceId) { console.error("no workflow instance:", JSON.stringify(w360.workflow).slice(0, 200)); process.exit(1); }
  console.log("workflow instance:", instanceId, "| stage:", wf.currentStage);

  for (let round = 1; round <= 40; round++) {
    const tasks = await j(await (await fetch(`${API}/api/v1/workflows/definition/runtime/${instanceId}/tasks`, { headers: H })).text());
    const list = Array.isArray(tasks) ? tasks : tasks.items || tasks.tasks || [];
    const actionable = list.filter((t) => ["Open", "Claimed"].includes((t.status || "")));
    if (!actionable.length) {
      const inst = await j(await (await fetch(`${API}/api/v1/orders/${order.id}/360`, { headers: H })).text());
      const stage = inst.workflow?.instance?.currentStage ?? inst.workflow?.currentStage;
      console.log(`round ${round}: no open tasks — workflow stage: ${stage}`);
      if (/completed|delivery|shipping/i.test(stage || "")) { console.log("DONE — reached:", stage); break; }
      await sleep(1500);
      continue;
    }
    for (const t of actionable) {
      const claim = await fetch(`${API}/api/v1/workflows/definition/runtime/tasks/${t.id}/claim`, { method: "POST", headers: H, body: JSON.stringify({ version: t.version }) });
      const claimed = await j(claim.status === 204 ? "{}" : await claim.text());
      const ver = claimed.version ?? t.version;
      const res = await post(`/api/v1/workflows/definition/runtime/tasks/${t.id}/complete`, { resultJson: JSON.stringify({ outcome }), attachments: [], version: ver });
      const fail = res._raw || res.problem || res.code || (res.isSuccess === false ? res.error : null);
      console.log(`round ${round}: ${t.nodeKey || t.id} claim=${claim.status} complete=${fail ? "FAIL " + JSON.stringify(fail).slice(0, 200) : "ok"}`);
    }
    await sleep(1500);
  }

  const fin = await j(await (await fetch(`${API}/api/v1/orders/${order.id}/360`, { headers: H })).text());
  const inst = fin.workflow?.instance || fin.workflow;
  console.log("final stage:", inst?.currentStage, "| status:", inst?.status);
  console.log("order status:", order.status);
}
main().catch((e) => { console.error(e); process.exit(1); });
