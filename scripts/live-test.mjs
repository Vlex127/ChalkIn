// Live end-to-end test against the real Supabase project + /api/sync.
// Creates throwaway lecturer/student accounts, binds devices, syncs a
// session, then submits check-ins inside and outside the class geofence.
// Run: node scripts/live-test.mjs   (needs .env; starts `next start` itself
// or pass BASE=http://localhost:3000)

import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(new URL("../.env", import.meta.url), "utf8")
    .split("\n")
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")];
    }),
);

const SUPA_URL = env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE = env.SUPABASE_SERVICE_ROLE_KEY;
const BASE = process.env.BASE ?? "http://localhost:3000";

if (!SUPA_URL || !ANON || !SERVICE) {
  console.error("Missing Supabase env vars in .env");
  process.exit(1);
}

const admin = createClient(SUPA_URL, SERVICE, { auth: { persistSession: false } });
const anon = createClient(SUPA_URL, ANON, { auth: { persistSession: false } });

const stamp = Date.now().toString(36);
const PASSWORD = "LiveTest!" + stamp;
const LECTURER_EMAIL = `live-lecturer-${stamp}@chalkin.test`;
const STUDENT_EMAIL = `live-student-${stamp}@chalkin.test`;
const MATRIC = `LIVE/${stamp.toUpperCase()}`;
const MATRIC2 = `LIVE2/${stamp.toUpperCase()}`;

// Lagos-ish class location.
const CLASS = { lat: 6.5244, lng: 3.3792 };
const NEAR = { lat: 6.52445, lng: 3.37925, accuracyM: 12 }; // ~10 m away
const FAR = { lat: 6.6, lng: 3.5, accuracyM: 20 }; // ~12 km away

const round6 = (n) => Number(n.toFixed(6));
const canonSub = (p) =>
  [
    "chalkin:submission:v1",
    p.id, p.courseId, p.codeEntered, p.clientTs,
    p.lat === null ? "" : p.lat.toFixed(6),
    p.lng === null ? "" : p.lng.toFixed(6),
    p.accuracyM === null ? "" : p.accuracyM.toFixed(0),
  ].join("|");
const canonSess = (p) =>
  [
    "chalkin:session:v1",
    p.id, p.courseId, p.code, p.openedAt, p.closedAt ?? "",
    p.lat === null ? "" : p.lat.toFixed(6),
    p.lng === null ? "" : p.lng.toFixed(6),
  ].join("|");

async function makeKey() {
  const pair = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );
  const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  return { privateKey: pair.privateKey, publicJwk };
}

const b64 = (buf) => Buffer.from(buf).toString("base64");
async function sign(privateKey, message) {
  const sig = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    privateKey,
    new TextEncoder().encode(message),
  );
  return b64(sig);
}

async function sync(token, items) {
  const res = await fetch(`${BASE}/api/sync`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ items }),
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

const results = { steps: [] };
const step = (name, ok, detail = "") => {
  results.steps.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

try {
  // ---- accounts -----------------------------------------------------------
  const { data: lecAuth, error: lecErr } = await admin.auth.admin.createUser({
    email: LECTURER_EMAIL,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { role: "lecturer", full_name: "Live Test Lecturer", staff_no: `STF-${stamp}` },
  });
  if (lecErr) throw lecErr;
  const lecturerId = lecAuth.user.id;

  const { data: stuAuth, error: stuErr } = await admin.auth.admin.createUser({
    email: STUDENT_EMAIL,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { role: "student", full_name: "Live Test Student", matric_no: MATRIC },
  });
  if (stuErr) throw stuErr;
  const studentId = stuAuth.user.id;

  const { data: stu2Auth, error: stu2Err } = await admin.auth.admin.createUser({
    email: `live-student2-${stamp}@chalkin.test`,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { role: "student", full_name: "Live Test Student Two", matric_no: MATRIC2 },
  });
  if (stu2Err) throw stu2Err;
  const student2Id = stu2Auth.user.id;
  const STUDENT2_EMAIL = `live-student2-${stamp}@chalkin.test`;
  step("create lecturer + student accounts", true, `${lecturerId.slice(0, 8)} / ${studentId.slice(0, 8)} / ${student2Id.slice(0, 8)}`);

  // Approve lecturer (students auto-approve via trigger).
  await admin.from("profiles").update({ approved: true }).eq("id", lecturerId);
  await admin.from("profiles").update({ matric_no: MATRIC }).eq("id", studentId);
  await admin.from("profiles").update({ matric_no: MATRIC2 }).eq("id", student2Id);

  // ---- course + roster ----------------------------------------------------
  const { data: course, error: courseErr } = await admin
    .from("courses")
    .insert({ code: `LIVE-${stamp.slice(-6)}`, title: "Live E2E Course", semester: "2026/2027-1" })
    .select("id")
    .single();
  if (courseErr) throw courseErr;
  const courseId = course.id;

  await admin.from("course_lecturers").insert({ course_id: courseId, lecturer_id: lecturerId });
  await admin.from("enrollments").insert([
    { course_id: courseId, matric_no: MATRIC, full_name: "Live Test Student" },
    { course_id: courseId, matric_no: MATRIC2, full_name: "Live Test Student Two" },
  ]);
  step("create course + enrollment", true, courseId);

  // ---- devices ------------------------------------------------------------
  const lecKey = await makeKey();
  const stuKey = await makeKey();
  const stu2Key = await makeKey();
  await admin.from("devices").insert({ user_id: lecturerId, public_key: lecKey.publicJwk, label: "live-test-lecturer" });
  await admin.from("devices").insert({ user_id: studentId, public_key: stuKey.publicJwk, label: "live-test-student" });
  await admin.from("devices").insert({ user_id: student2Id, public_key: stu2Key.publicJwk, label: "live-test-student2" });
  step("bind device keys (service-side)", true);

  // ---- tokens -------------------------------------------------------------
  const { data: lecSignIn, error: lecSignErr } = await anon.auth.signInWithPassword({ email: LECTURER_EMAIL, password: PASSWORD });
  if (lecSignErr) throw lecSignErr;
  const { data: stuSignIn, error: stuSignErr } = await anon.auth.signInWithPassword({ email: STUDENT_EMAIL, password: PASSWORD });
  if (stuSignErr) throw stuSignErr;
  const { data: stu2SignIn, error: stu2SignErr } = await anon.auth.signInWithPassword({ email: STUDENT2_EMAIL, password: PASSWORD });
  if (stu2SignErr) throw stu2SignErr;
  const lecToken = lecSignIn.session.access_token;
  const stuToken = stuSignIn.session.access_token;
  const stu2Token = stu2SignIn.session.access_token;
  step("sign in all users", true);

  // ---- session sync -------------------------------------------------------
  const openedAt = new Date(Date.now() - 60_000).toISOString();
  const closedAt = new Date(Date.now() + 4 * 60_000).toISOString();
  const sessionId = crypto.randomUUID();
  const sessionPayload = {
    id: sessionId, courseId, code: "731904",
    openedAt, closedAt,
    lat: round6(CLASS.lat), lng: round6(CLASS.lng),
  };
  const sessItem = {
    kind: "session",
    payload: sessionPayload,
    signature: await sign(lecKey.privateKey, canonSess(sessionPayload)),
  };
  const sessSync = await sync(lecToken, [sessItem]);
  const sessOk = sessSync.body?.results?.[0]?.ok === true;
  step("lecturer session syncs", sessOk, JSON.stringify(sessSync.body?.results ?? sessSync.body));

  // ---- check-ins ----------------------------------------------------------
  const clientTs = new Date().toISOString();
  const mkSub = async (loc, code, acc) => {
    const payload = {
      id: crypto.randomUUID(), courseId,
      codeEntered: code, clientTs,
      lat: loc.lat, lng: loc.lng, accuracyM: acc,
    };
    return {
      kind: "submission",
      payload,
      signature: await sign(stuKey.privateKey, canonSub(payload)),
      id: payload.id,
    };
  };

  const near = await mkSub(NEAR, "731904", NEAR.accuracyM);
  const wrongCode = await mkSub(NEAR, "000000", NEAR.accuracyM);

  const subSync = await sync(stuToken, [near, wrongCode]);
  step("near + wrong-code submissions accepted", subSync.status === 200, `http ${subSync.status}`);

  // Far check-in comes from a second student: one submission per session.
  const farPayload = {
    id: crypto.randomUUID(), courseId,
    codeEntered: "731904", clientTs,
    lat: FAR.lat, lng: FAR.lng, accuracyM: FAR.accuracyM,
  };
  const far = {
    kind: "submission",
    payload: farPayload,
    signature: await sign(stu2Key.privateKey, canonSub(farPayload)),
    id: farPayload.id,
  };
  const farSync = await sync(stu2Token, [far]);
  step("far submission accepted", farSync.status === 200, `http ${farSync.status}`);

  // Give verification a moment, then read final statuses.
  await new Promise((r) => setTimeout(r, 1500));
  const { data: subs } = await admin
    .from("submissions")
    .select("id, code_entered, status, flag_reason")
    .in("id", [near.id, far.id, wrongCode.id]);
  const byId = new Map((subs ?? []).map((s) => [s.id, s]));

  const nearRow = byId.get(near.id);
  const farRow = byId.get(far.id);
  const wrongRow = byId.get(wrongCode.id);

  step("near check-in verified", nearRow?.status === "verified", `${nearRow?.status} ${nearRow?.flag_reason ?? ""}`);
  step("far check-in flagged (distance)", farRow?.status === "flagged", `${farRow?.status} — ${farRow?.flag_reason ?? ""}`);
  step("wrong-code check-in stays pending", wrongRow?.status === "pending", wrongRow?.status);

  const passed = results.steps.filter((s) => s.ok).length;
  console.log(`\n${passed}/${results.steps.length} checks passed`);
  console.log(`course=${courseId} session=${sessionId}`);
  process.exit(passed === results.steps.length ? 0 : 1);
} catch (err) {
  console.error("LIVE TEST ERROR:", err?.message ?? err);
  process.exit(1);
}
